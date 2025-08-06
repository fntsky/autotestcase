import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';

const execAsync = promisify(exec);

/**
 * C++ 程序运行器
 * 负责编译和执行 C++ 文件
 */
export class CppRunner {
	
	/**
	 * 运行 C++ 文件
	 * @param filePath C++ 文件路径
	 * @param input 输入数据
	 * @returns Promise<string> 程序输出结果
	 */
	public async runCppFile(filePath: string, input: string): Promise<string> {
		const fileBaseName = filePath.replace(/\.cpp$/, '');
		
		try {
			// 编译阶段
			await this.compileCppFile(filePath, fileBaseName);
			
			// 运行阶段
			const output = await this.executeCppProgram(fileBaseName, input);
			
			return output;
		} catch (error) {
			throw error;
		}
	}

	/**
	 * 编译 C++ 文件
	 * @param sourceFile 源文件路径
	 * @param outputFile 输出文件路径
	 */
	private async compileCppFile(sourceFile: string, outputFile: string): Promise<void> {
		try {
			const compileCommand = `g++ "${sourceFile}" -o "${outputFile}"`;
			const { stderr } = await execAsync(compileCommand);
			
			if (stderr && stderr.trim()) {
				throw new Error(`编译错误:\n${stderr}`);
			}
		} catch (error: any) {
			if (error.message.includes('编译错误:')) {
				throw error;
			}
			throw new Error(`编译失败: ${error.message}`);
		}
	}

	/**
	 * 执行编译后的 C++ 程序
	 * @param executablePath 可执行文件路径
	 * @param input 程序输入
	 * @returns Promise<string> 程序输出
	 */
	private async executeCppProgram(executablePath: string, input: string): Promise<string> {
		return new Promise((resolve, reject) => {
			const child = exec(`"${executablePath}"`, (error, stdout, stderr) => {
				if (error) {
					reject(new Error(`运行错误:\n${stderr || error.message}`));
					return;
				}

				let result = '';
				
				// 只显示程序输出，不显示输入
				if (stdout && stdout.trim()) {
					result = `输出:\n${stdout.trim()}`;
				} else {
					result = '程序执行完成，无输出';
				}
				
				// 如果有错误输出，也显示出来
				if (stderr && stderr.trim()) {
					result += `\n\n错误输出:\n${stderr.trim()}`;
				}
				
				resolve(result);
			});

			// 向程序发送输入数据
			if (child.stdin) {
				child.stdin.write(input);
				child.stdin.end();
			}
		});
	}

	/**
	 * 检查是否安装了 g++ 编译器
	 * @returns Promise<boolean>
	 */
	public async checkCompilerAvailable(): Promise<boolean> {
		try {
			await execAsync('g++ --version');
			return true;
		} catch (error) {
			return false;
		}
	}
}
