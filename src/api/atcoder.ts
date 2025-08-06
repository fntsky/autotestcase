import { OJParser, ParseResult, ProblemInfo, TestCase } from './base';

/**
 * AtCoder 平台解析器
 */
export class AtCoderParser extends OJParser {
    readonly platformName = 'AtCoder';

    readonly urlPatterns = [
        /^https?:\/\/atcoder\.jp\/contests\/[^\/]+\/tasks\/[^\/]+$/
    ];

    /**
     * 解析 AtCoder 题目页面
     */
    async parse(url: string): Promise<ParseResult> {
        try {
            const html = await this.fetchPage(url);
            const problemInfo = this.extractProblemInfo(html, url);

            return {
                success: true,
                data: problemInfo
            };
        } catch (error) {
            return {
                success: false,
                error: `解析 AtCoder 题目失败: ${error}`
            };
        }
    }

    /**
     * 提取题目信息
     */
    private extractProblemInfo(html: string, url: string): ProblemInfo {
        const title = this.extractTitle(html);
        const testCases = this.extractTestCases(html);
        const timeLimit = this.extractTimeLimit(html);
        const memoryLimit = this.extractMemoryLimit(html);

        return {
            title,
            url,
            timeLimit,
            memoryLimit,
            testCases
        };
    }

    /**
     * 提取题目标题
     */
    private extractTitle(html: string): string {
        const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/);
        if (titleMatch) {
            return this.cleanText(titleMatch[1]);
        }

        const spanMatch = html.match(/<span[^>]*class="h2"[^>]*>([^<]+)<\/span>/);
        if (spanMatch) {
            return this.cleanText(spanMatch[1]);
        }

        return '未知题目';
    }

    /**
     * 提取测试用例
     */
    protected extractTestCases(html: string): TestCase[] {
        const testCases: TestCase[] = [];

        // AtCoder 样例通常在特定的section中
        const inputSections = Array.from(html.matchAll(/<h3[^>]*>Sample Input \d+<\/h3>[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g));
        const outputSections = Array.from(html.matchAll(/<h3[^>]*>Sample Output \d+<\/h3>[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g));

        const minLength = Math.min(inputSections.length, outputSections.length);

        for (let i = 0; i < minLength; i++) {
            const input = this.cleanSampleText(inputSections[i][1]);
            const output = this.cleanSampleText(outputSections[i][1]);

            if (input && output) {
                testCases.push({
                    input,
                    output,
                    description: `Sample ${i + 1}`
                });
            }
        }

        if (testCases.length === 0) {
            return this.extractFallbackSamples(html);
        }

        return testCases;
    }

    /**
     * 清理样例文本
     */
    private cleanSampleText(text: string): string {
        return text
            .replace(/<[^>]*>/g, '')
            .replace(/&nbsp;/g, ' ')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&amp;/g, '&')
            .trim();
    }

    /**
     * 备用样例提取方法
     */
    private extractFallbackSamples(html: string): TestCase[] {
        return [{
            input: "// 从 AtCoder 页面解析的样例\n// 请检查页面格式是否有变化",
            output: "// 样例输出",
            description: "解析失败的备用样例"
        }];
    }

    /**
     * 提取时间限制
     */
    private extractTimeLimit(html: string): string {
        const match = html.match(/Time Limit[：:]\s*(\d+(?:\.\d+)?)\s*sec/i);
        return match ? `${match[1]}s` : '';
    }

    /**
     * 提取内存限制
     */
    private extractMemoryLimit(html: string): string {
        const match = html.match(/Memory Limit[：:]\s*(\d+)\s*MB/i);
        return match ? `${match[1]}MB` : '';
    }
}
