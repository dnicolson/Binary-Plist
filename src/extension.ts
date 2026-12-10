import * as vscode from 'vscode';
import { BinaryPlistEditorProvider } from './binary-plist-editor-provider';

type OpenPlistUris = { [key: string]: string };

interface ParserQuickPickItem extends vscode.QuickPickItem {
  value: string;
}

const PARSER_OPTIONS: ParserQuickPickItem[] = [
  {
    label: 'libplist',
    description: 'Default',
    detail: 'Use libplist'
  },
  {
    label: 'plutil',
    detail: 'Use plutil command (macOS only)'
  },
  {
    label: 'python',
    detail: 'Use Python plistlib module'
  },
  {
    label: 'node',
    detail: 'Use Node.js bplist-parser and bplist-creator libraries'
  }
].map(option => ({ ...option, value: option.label }));

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(BinaryPlistEditorProvider.register(context));
  context.subscriptions.push(vscode.commands.registerCommand('binaryPlist.setParser', setParser));

  const openPlistUris = context.workspaceState.get<OpenPlistUris>('openPlistUris');
  if (openPlistUris && typeof openPlistUris === 'object') {
    for (const fsPath of Object.keys(openPlistUris)) {
      try {
        vscode.commands.executeCommand('vscode.openWith', vscode.Uri.file(fsPath), 'binaryPlistEditor.edit');
      } catch (error) {
        console.error('Failed to reopen plist URI with custom editor:', fsPath, error);
      }
    }
  }
}

export function deactivate() {}

async function setParser(): Promise<void> {
  const resource = vscode.window.activeTextEditor?.document.uri;
  const config = vscode.workspace.getConfiguration('binaryPlist', resource);
  const currentParser = config.get<string>('engine', 'libplist');
  const selected = await vscode.window.showQuickPick(
    PARSER_OPTIONS.map(option => ({
      ...option,
      picked: option.value === currentParser
    })),
    {
      placeHolder: 'Select binary plist parser'
    }
  );

  if (!selected) {
    return;
  }

  if (selected.value === currentParser) {
    vscode.window.showInformationMessage(`Binary Plist parser already set to ${selected.value}.`);
    return;
  }

  await config.update('engine', selected.value, getConfigurationTarget(config.inspect('engine')));
  vscode.window.showInformationMessage(`Binary Plist parser set to ${selected.value}. Open plists keep their current parser until closed and reopened.`);
}

function getConfigurationTarget(inspection: { workspaceFolderValue?: unknown; workspaceValue?: unknown } | undefined): vscode.ConfigurationTarget {
  if (inspection?.workspaceFolderValue !== undefined) {
    return vscode.ConfigurationTarget.WorkspaceFolder;
  }

  if (inspection?.workspaceValue !== undefined) {
    return vscode.ConfigurationTarget.Workspace;
  }

  return vscode.ConfigurationTarget.Global;
}
