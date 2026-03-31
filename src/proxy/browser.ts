import { BunRequest } from 'bun'

const TARGET_BASE_URL = 'http://172.17.0.2:3000'

interface ProxyRequest extends BunRequest {
  params: {
    projectId: string
  }
}

// Script to inject into HTML pages to rewrite URLs
const URL_REWRITE_SCRIPT = `
<script>
(function() {
  // Get the current proxy base URL
  const proxyBase = window.location.origin + window.location.pathname.split('/proxy/browser/')[0] + '/proxy/browser/' + window.location.pathname.split('/proxy/browser/')[1].split('/')[0];
  
  // Rewrite fetch requests
  const originalFetch = window.fetch;
  window.fetch = function(url, options) {
    if (typeof url === 'string' && url.startsWith('/')) {
      url = proxyBase + '?path=' + encodeURIComponent(url);
    }
    return originalFetch(url, options);
  };
  
  // Rewrite XMLHttpRequest
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url, async, user, password) {
    if (typeof url === 'string' && url.startsWith('/')) {
      url = proxyBase + '?path=' + encodeURIComponent(url);
    }
    return originalOpen.call(this, method, url, async, user, password);
  };
  
  // Rewrite all relative URLs in the document
  function rewriteUrls() {
    // Rewrite script src attributes
    document.querySelectorAll('script[src]').forEach(script => {
      if (script.src.includes(window.location.origin) && script.src.includes('/')) {
        const path = script.src.split(window.location.origin)[1];
        if (path.startsWith('/')) {
          script.src = proxyBase + '?path=' + encodeURIComponent(path);
        }
      }
    });
    
    // Rewrite link href attributes (CSS, etc.)
    document.querySelectorAll('link[href]').forEach(link => {
      if (link.href.includes(window.location.origin) && link.href.includes('/')) {
        const path = link.href.split(window.location.origin)[1];
        if (path.startsWith('/')) {
          link.href = proxyBase + '?path=' + encodeURIComponent(path);
        }
      }
    });
    
    // Rewrite img src attributes
    document.querySelectorAll('img[src]').forEach(img => {
      if (img.src.includes(window.location.origin) && img.src.includes('/')) {
        const path = img.src.split(window.location.origin)[1];
        if (path.startsWith('/')) {
          img.src = proxyBase + '?path=' + encodeURIComponent(path);
        }
      }
    });
  }
  
  // Run immediately and also on DOM changes
  rewriteUrls();
  
  // Watch for dynamic content changes
  const observer = new MutationObserver(rewriteUrls);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();
</script>
`

export const proxyBrowser = {
  '/proxy/browser/:projectId': {
    async GET(req: ProxyRequest) {
      const url = new URL(req.url)
      const pathParam = url.searchParams.get('path')

      if (!pathParam) {
        return new Response('Missing path parameter. Use ?path=<target_path>', {
          status: 400,
        })
      }

      try {
        // Construct target URL
        const targetUrl = new URL(pathParam, TARGET_BASE_URL)

        // Prepare headers for forwarding
        const headers = new Headers()
        for (const [key, value] of req.headers.entries()) {
          // Skip some headers that shouldn't be forwarded
          if (
            ![
              'host',
              'connection',
              'content-length',
              'accept-encoding',
            ].includes(key.toLowerCase())
          ) {
            headers.set(key, value)
          }
        }

        // Forward the request
        const response = await fetch(targetUrl.toString(), {
          method: 'GET',
          headers,
        })

        // Get response body as array buffer to preserve original format
        const responseBuffer = await response.arrayBuffer()

        // Forward response headers but remove problematic ones
        const responseHeaders = new Headers()
        for (const [key, value] of response.headers.entries()) {
          // Skip encoding headers that can cause issues
          if (
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
            ].includes(key.toLowerCase())
          ) {
            responseHeaders.set(key, value)
          }
        }

        // Check if this is HTML content and inject our script
        const contentType = response.headers.get('content-type') || ''
        if (contentType.includes('text/html')) {
          const htmlText = new TextDecoder().decode(responseBuffer)
          const modifiedHtml = htmlText.replace(
            '</head>',
            URL_REWRITE_SCRIPT + '</head>'
          )
          const modifiedBuffer = new TextEncoder().encode(modifiedHtml)

          return new Response(modifiedBuffer, {
            status: response.status,
            statusText: response.statusText,
            headers: responseHeaders,
          })
        }

        return new Response(responseBuffer, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        })
      } catch (error) {
        console.error('Proxy error:', error)
        return new Response(
          `Proxy error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          {
            status: 500,
          }
        )
      }
    },

    async POST(req: ProxyRequest) {
      const url = new URL(req.url)
      const pathParam = url.searchParams.get('path')

      if (!pathParam) {
        return new Response('Missing path parameter. Use ?path=<target_path>', {
          status: 400,
        })
      }

      try {
        // Get the request payload
        const payload = await req.json()

        // Construct target URL
        const targetUrl = new URL(pathParam, TARGET_BASE_URL)

        // Prepare headers for forwarding
        const headers = new Headers()
        for (const [key, value] of req.headers.entries()) {
          // Skip some headers that shouldn't be forwarded
          if (
            ![
              'host',
              'connection',
              'content-length',
              'accept-encoding',
            ].includes(key.toLowerCase())
          ) {
            headers.set(key, value)
          }
        }

        // Set content type for JSON payload
        headers.set('Content-Type', 'application/json')

        // Forward the request with payload
        const response = await fetch(targetUrl.toString(), {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        })

        // Get response body as array buffer to preserve original format
        const responseBuffer = await response.arrayBuffer()

        // Forward response headers but remove problematic ones
        const responseHeaders = new Headers()
        for (const [key, value] of response.headers.entries()) {
          // Skip encoding headers that can cause issues
          if (
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
            ].includes(key.toLowerCase())
          ) {
            responseHeaders.set(key, value)
          }
        }

        return new Response(responseBuffer, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        })
      } catch (error) {
        console.error('Proxy error:', error)
        return new Response(
          `Proxy error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          {
            status: 500,
          }
        )
      }
    },
  },

  // Handle all other requests that might come from HTML content
  '/proxy/browser/:projectId/*': {
    async GET(req: ProxyRequest) {
      const pathname = req.url.split('/proxy/browser/')[1]?.split('?')[0] || ''

      // Extract the actual path from the URL
      const actualPath = pathname.replace(/^[^/]+\//, '') // Remove projectId

      if (!actualPath) {
        return new Response('Invalid path', { status: 400 })
      }

      try {
        // Construct target URL
        const targetUrl = new URL(actualPath, TARGET_BASE_URL)

        // Prepare headers for forwarding
        const headers = new Headers()
        for (const [key, value] of req.headers.entries()) {
          // Skip some headers that shouldn't be forwarded
          if (
            ![
              'host',
              'connection',
              'content-length',
              'accept-encoding',
            ].includes(key.toLowerCase())
          ) {
            headers.set(key, value)
          }
        }

        // Forward the request
        const response = await fetch(targetUrl.toString(), {
          method: 'GET',
          headers,
        })

        // Get response body as array buffer to preserve original format
        const responseBuffer = await response.arrayBuffer()

        // Forward response headers but remove problematic ones
        const responseHeaders = new Headers()
        for (const [key, value] of response.headers.entries()) {
          // Skip encoding headers that can cause issues
          if (
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
            ].includes(key.toLowerCase())
          ) {
            responseHeaders.set(key, value)
          }
        }

        return new Response(responseBuffer, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        })
      } catch (error) {
        console.error('Proxy error:', error)
        return new Response(
          `Proxy error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          {
            status: 500,
          }
        )
      }
    },

    async POST(req: ProxyRequest) {
      const pathname = req.url.split('/proxy/browser/')[1]?.split('?')[0] || ''

      // Extract the actual path from the URL
      const actualPath = pathname.replace(/^[^/]+\//, '') // Remove projectId

      if (!actualPath) {
        return new Response('Invalid path', { status: 400 })
      }

      try {
        // Get the request payload
        const payload = await req.json()

        // Construct target URL
        const targetUrl = new URL(actualPath, TARGET_BASE_URL)

        // Prepare headers for forwarding
        const headers = new Headers()
        for (const [key, value] of req.headers.entries()) {
          // Skip some headers that shouldn't be forwarded
          if (
            ![
              'host',
              'connection',
              'content-length',
              'accept-encoding',
            ].includes(key.toLowerCase())
          ) {
            headers.set(key, value)
          }
        }

        // Set content type for JSON payload
        headers.set('Content-Type', 'application/json')

        // Forward the request with payload
        const response = await fetch(targetUrl.toString(), {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        })

        // Get response body as array buffer to preserve original format
        const responseBuffer = await response.arrayBuffer()

        // Forward response headers but remove problematic ones
        const responseHeaders = new Headers()
        for (const [key, value] of response.headers.entries()) {
          // Skip encoding headers that can cause issues
          if (
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
            ].includes(key.toLowerCase())
          ) {
            responseHeaders.set(key, value)
          }
        }

        return new Response(responseBuffer, {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
        })
      } catch (error) {
        console.error('Proxy error:', error)
        return new Response(
          `Proxy error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          {
            status: 500,
          }
        )
      }
    },
  },
}
