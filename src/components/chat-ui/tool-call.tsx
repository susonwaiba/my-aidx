import { Wrench } from 'lucide-react'

interface ToolCallProps {
  toolCall: {
    id: string
    type: string
    function: {
      name: string
      arguments: string
    }
  }
}

export function ToolCall({ toolCall }: ToolCallProps) {
  const functionName = toolCall.function?.name || 'Unknown Tool'
  const argumentsStr = toolCall.function?.arguments || '{}'
  
  let parsedArgs: any = {}
  try {
    parsedArgs = JSON.parse(argumentsStr)
  } catch (error) {
    console.error('Error parsing tool call arguments:', error)
  }

  return (
    <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg p-3 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <Wrench className="w-4 h-4 text-orange-600 dark:text-orange-400" />
        <span className="text-sm font-medium text-orange-800 dark:text-orange-200">
          Tool Call: {functionName}
        </span>
      </div>
      
      {Object.keys(parsedArgs).length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-orange-700 dark:text-orange-300 font-medium">
            Arguments:
          </div>
          <div className="bg-white dark:bg-gray-900 border border-orange-200 dark:border-orange-700 rounded p-2">
            <pre className="text-xs text-orange-800 dark:text-orange-200 overflow-x-auto">
              {JSON.stringify(parsedArgs, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  )
} 