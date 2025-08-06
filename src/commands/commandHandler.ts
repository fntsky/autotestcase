import * as vscode from 'vscode';
import { TestCasePanel } from '../webview/testCasePanel';

/**
 * 命令处理器
 * 负责注册和处理所有扩展命令
 */
export class CommandHandler {

	constructor(private extensionUri: vscode.Uri) { }

	/**
	 * 注册所有命令
	 * @param context 扩展上下文
	 */
	public registerCommands(context: vscode.ExtensionContext): void {
		// Hello World 命令
		const helloWorldCommand = vscode.commands.registerCommand('autotestcase.helloWorld', () => {
			vscode.window.showInformationMessage('Hello from AutoTestCase!');
		});

		// 打开测试用例面板命令
		const openPanelCommand = vscode.commands.registerCommand('autotestcase.openTestCasePanel', () => {
			const activeEditor = vscode.window.activeTextEditor;
			const filePath = activeEditor?.document.fileName;
			TestCasePanel.createOrShow(this.extensionUri, filePath);
		});

		// 运行 C++ 程序命令
		const runCppCommand = vscode.commands.registerCommand('autotestcase.runCppWithInput', async () => {
			await this.handleRunCppCommand();
		});

		// 注册所有命令到上下文
		context.subscriptions.push(helloWorldCommand);
		context.subscriptions.push(openPanelCommand);
		context.subscriptions.push(runCppCommand);
	}

	/**
	 * 处理运行 C++ 程序命令
	 */
	private async handleRunCppCommand(): Promise<void> {
		const activeEditor = vscode.window.activeTextEditor;

		// 检查是否打开了 C++ 文件
		if (!activeEditor || !activeEditor.document.fileName.endsWith('.cpp')) {
			vscode.window.showErrorMessage('请先打开一个C++文件');
			return;
		}

		// 打开测试用例面板
		const panel = TestCasePanel.createOrShow(this.extensionUri, activeEditor.document.fileName);

		// 检查是否有输入数据，如果没有则提示用户
		const testInput = panel.getTestInput();
		if (!testInput.trim()) {
			vscode.window.showInformationMessage(
				'测试用例面板已打开，请输入测试数据然后点击运行按钮',
				'知道了'
			);
			return;
		}

		// 如果有输入数据，直接运行
		panel.runTest();
	}
}
