import { OJParser, ParseResult, ProblemInfo, TestCase } from './base';

/**
 * Codeforces 平台解析器
 */
export class CodeforcesParser extends OJParser {
    readonly platformName = 'Codeforces';

    readonly urlPatterns = [
        /^https?:\/\/codeforces\.com\/problemset\/problem\/\d+\/[A-Z]\d*$/,
        /^https?:\/\/codeforces\.com\/contest\/\d+\/problem\/[A-Z]\d*$/
    ];

    /**
     * 解析 Codeforces 题目页面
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
                error: `解析 Codeforces 题目失败: ${error}`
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
        const tags = this.extractTags(html);

        return {
            title,
            url,
            timeLimit,
            memoryLimit,
            tags,
            testCases
        };
    }

    /**
     * 提取题目标题
     */
    private extractTitle(html: string): string {
        const titleMatch = html.match(/<div[^>]*class="title"[^>]*>([^<]+)<\/div>/);
        if (titleMatch) {
            return this.cleanText(titleMatch[1]);
        }

        // 备用方案
        const h3Match = html.match(/<h3[^>]*>([^<]+)<\/h3>/);
        if (h3Match) {
            return this.cleanText(h3Match[1]);
        }

        return '未知题目';
    }

    /**
     * 提取测试用例
     */
    protected extractTestCases(html: string): TestCase[] {
        const testCases: TestCase[] = [];

        // Codeforces 的样例通常在 sample-test div 中
        const sampleSection = html.match(/<div[^>]*class="sample-test"[^>]*>([\s\S]*?)<\/div>/);
        if (!sampleSection) {
            return this.extractFallbackSamples(html);
        }

        const sampleHtml = sampleSection[1];

        // 提取输入样例
        const inputMatches = Array.from(sampleHtml.matchAll(/<div[^>]*class="input"[^>]*>[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g));
        const outputMatches = Array.from(sampleHtml.matchAll(/<div[^>]*class="output"[^>]*>[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/g));

        const minLength = Math.min(inputMatches.length, outputMatches.length);

        for (let i = 0; i < minLength; i++) {
            const input = this.cleanSampleText(inputMatches[i][1]);
            const output = this.cleanSampleText(outputMatches[i][1]);

            if (input && output) {
                testCases.push({
                    input,
                    output,
                    description: `Sample ${i + 1}`
                });
            }
        }

        return testCases;
    }

    /**
     * 清理样例文本
     */
    private cleanSampleText(text: string): string {
        return text
            .replace(/<br\s*\/?>/gi, '\n') // 替换<br>为换行
            .replace(/<[^>]*>/g, '') // 移除其他HTML标签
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
            input: "// 从 Codeforces 页面解析的样例\n// 请检查页面格式是否有变化",
            output: "// 样例输出",
            description: "解析失败的备用样例"
        }];
    }

    /**
     * 提取时间限制
     */
    private extractTimeLimit(html: string): string {
        const match = html.match(/time limit per test<\/div>[\s\S]*?(\d+(?:\.\d+)?)\s*second/i);
        return match ? `${match[1]}s` : '';
    }

    /**
     * 提取内存限制
     */
    private extractMemoryLimit(html: string): string {
        const match = html.match(/memory limit per test<\/div>[\s\S]*?(\d+)\s*megabyte/i);
        return match ? `${match[1]}MB` : '';
    }

    /**
     * 提取标签
     */
    private extractTags(html: string): string[] {
        const tags: string[] = [];
        const tagPattern = /class="tag-box"[^>]*>([^<]+)<\/[^>]+>/gi;
        let match;

        while ((match = tagPattern.exec(html)) !== null) {
            tags.push(this.cleanText(match[1]));
        }

        return tags;
    }
}
