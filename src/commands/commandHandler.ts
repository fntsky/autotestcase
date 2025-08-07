import * as vscode from 'vscode';
import { TestCaseSidebarProvider } from '../webview/testCaseSidebarProvider';

/**
 * 命令处理器
 * 负责注册和处理所有扩展命令
 */
export class CommandHandler {

	constructor(
		private extensionUri: vscode.Uri,
		private sidebarProvider?: TestCaseSidebarProvider
	) { }

	/**
	 * 注册所有命令
	 * @param context 扩展上下文
	 */
	public registerCommands(context: vscode.ExtensionContext): void {
		// Hello World 命令
		const helloWorldCommand = vscode.commands.registerCommand('autotestcase.helloWorld', () => {
			vscode.window.showInformationMessage('Hello from AutoTestCase!');
		});

		// 运行 C++ 程序命令
		const runCppCommand = vscode.commands.registerCommand('autotestcase.runCppWithInput', async () => {
			await this.handleRunCppCommand();
		});

		// 注册所有命令到上下文
		context.subscriptions.push(helloWorldCommand);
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

		// 显示辅助侧边栏和测试用例视图
		vscode.commands.executeCommand('workbench.action.toggleAuxiliaryBar');
		vscode.commands.executeCommand('workbench.view.extension.autotestcase-auxiliary');

		// 提示用户使用侧边栏
		vscode.window.showInformationMessage(
			'测试用例侧边栏已打开，请输入测试数据然后点击运行按钮',
			'知道了'
		);
	}
}
