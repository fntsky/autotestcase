/**
 * 测试用例数据结构
 */
export interface TestCase {
    input: string;
    output: string;
    description?: string;
}

/**
 * 题目信息
 */
export interface ProblemInfo {
    title: string;
    url: string;
    timeLimit?: string;
    memoryLimit?: string;
    difficulty?: string;
    tags?: string[];
    description?: string;
    testCases: TestCase[];
}

/**
 * 解析结果
 */
export interface ParseResult {
    success: boolean;
    data?: ProblemInfo;
    error?: string;
}

// Import cheerio type
import { CheerioAPI } from 'cheerio';

/**
 * OJ 平台解析器抽象基类
 */
export abstract class OJParser {
    /**
     * 平台名称
     */
    abstract readonly platformName: string;

    /**
     * 支持的URL模式（正则表达式）
     */
    abstract readonly urlPatterns: RegExp[];

    /**
     * 检查URL是否被此解析器支持
     */
    canHandle(url: string): boolean {
        return this.urlPatterns.some(pattern => pattern.test(url));
    }

    /**
     * 解析题目页面
     */
    abstract parse(url: string): Promise<ParseResult>;

    /**
     * 获取页面内容
     */
    protected async fetchPage(url: string): Promise<string> {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            return await response.text();
        } catch (error) {
            throw new Error(`获取页面失败: ${error}`);
        }
    }

    /**
     * 清理文本内容
     */
    protected cleanText(text: string): string {
        return text.replace(/\s+/g, ' ').trim();
    }

    protected abstract extractTestCases(src: string | CheerioAPI): TestCase[];


}
