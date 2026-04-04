

## Cursor agent hi

```console
[suson@sws ]$ agent --output-format=stream-json --stream-partial-output --print --yolo "Hi"
{"type":"system","subtype":"init","apiKeySource":"login","cwd":"/home/suson/me/react-block-editor","session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","model":"Composer 2 Fast","permissionMode":"default"}
{"type":"user","message":{"role":"user","content":[{"type":"text","text":"Hi"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425"}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\nHi.\n\nYou’re i"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233532}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"n the **react-blo"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233540}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"ck-editor** repo with"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233558}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":" some in-progress c"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233584}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"hanges (including "}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233596}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"`block-state."}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233601}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"tsx` and edits to blocks/README/TODO). What would you like to work on next?"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","timestamp_ms":1775295233628}
{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"\nHi.\n\nYou’re in the **react-block-editor** repo with some in-progress changes (including `block-state.tsx` and edits to blocks/README/TODO). What would you like to work on next?"}]},"session_id":"0819c959-c41c-465d-995b-8a42c6d6a425"}
{"type":"result","subtype":"success","duration_ms":6902,"duration_api_ms":6902,"is_error":false,"result":"\nHi.\n\nYou’re in the **react-block-editor** repo with some in-progress changes (including `block-state.tsx` and edits to blocks/README/TODO). What would you like to work on next?","session_id":"0819c959-c41c-465d-995b-8a42c6d6a425","request_id":"e978e2a4-8394-41e0-b932-3e35b557f544","usage":{"inputTokens":5172,"outputTokens":81,"cacheReadTokens":5056,"cacheWriteTokens":0}}
```
