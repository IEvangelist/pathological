import * as vscode from "vscode";

export class AsciinemaEditorProvider implements vscode.CustomTextEditorProvider {
  public static readonly viewType = "pathological.asciinemaPlayer";

  constructor(private readonly context: vscode.ExtensionContext) {}

  public static register(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new AsciinemaEditorProvider(context);
    return vscode.window.registerCustomEditorProvider(AsciinemaEditorProvider.viewType, provider, {
      webviewOptions: {
        retainContextWhenHidden: true
      }
    });
  }

  public resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _token: vscode.CancellationToken
  ): void {
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, "media")]
    };

    webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, document.getText());

    const changeDocumentSubscription = vscode.workspace.onDidChangeTextDocument(e => {
      if (e.document.uri.toString() === document.uri.toString()) {
        webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview, document.getText());
      }
    });

    webviewPanel.onDidDispose(() => {
      changeDocumentSubscription.dispose();
    });
  }

  private getHtmlForWebview(webview: vscode.Webview, castContent: string): string {
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "media", "asciinema-player.css")
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, "media", "asciinema-player.min.js")
    );

    const nonce = getNonce();

    // Escape the cast content for embedding in JavaScript
    const escapedContent = JSON.stringify(castContent);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource};">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link href="${styleUri.toString()}" rel="stylesheet">
  <title>Asciinema Player</title>
  <style>
    body {
      margin: 0;
      padding: 16px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 100vh;
      background: var(--vscode-editor-background);
    }
    #player-container {
      max-width: 100%;
    }
  </style>
</head>
<body>
  <div id="player-container"></div>
  <script nonce="${nonce}" src="${scriptUri.toString()}"></script>
  <script nonce="${nonce}">
    (function() {
      const castContent = ${escapedContent};
      const container = document.getElementById('player-container');
      
      AsciinemaPlayer.create(
        { data: castContent },
        container,
        {
          fit: 'width',
          theme: 'asciinema'
        }
      );
    })();
  </script>
</body>
</html>`;
  }
}

function getNonce(): string {
  let text = "";
  const possible = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
