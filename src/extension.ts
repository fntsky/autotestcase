// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { TestCaseViewProvider } from './webview/testCaseProvider';
import { CommandHandler } from './commands/commandHandler';

/**
 * 扩展激活函数
 * 当扩展被激活时调用此方法
 * @param context 扩展上下文
 */
export function activate(context: vscode.ExtensionContext) {
	// 输出激活信息
	console.log('Congratulations, your extension "autotestcase" is now active!');

	// 创建测试用例视图提供程序
	const testCaseProvider = new TestCaseViewProvider(context.extensionUri);
	
	// 注册 WebView 视图提供程序
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(TestCaseViewProvider.viewType, testCaseProvider)
	);

	// 创建命令处理器并注册所有命令
	const commandHandler = new CommandHandler(testCaseProvider);
	commandHandler.registerCommands(context);
}

/**
 * 扩展停用函数
 * 当扩展被停用时调用此方法
 */
export function deactivate() {
	// 清理资源（如果需要的话）
}
