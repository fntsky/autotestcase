import { OJParser, ParseResult, ProblemInfo, TestCase } from './base';
import * as Cheerio from 'cheerio';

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
            const $ = Cheerio.load(html);
            const problemInfo = this.extractProblemInfo($, url);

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
    private extractProblemInfo($: Cheerio.CheerioAPI, url: string): ProblemInfo {
        const title = this.extractTitle($);
        const testCases = this.extractTestCases($);
        // const timeLimit = this.extractTimeLimit($);
        // const memoryLimit = this.extractMemoryLimit($);
        // const tags = this.extractTags($);

        return {
            title,
            url,
            // timeLimit,
            // memoryLimit,
            // tags,
            testCases
        };
    }

    /**
     * 提取题目标题
     */
    private extractTitle($: Cheerio.CheerioAPI): string {

        const titleElement = $('div.problem-statement > div.header > div.title');
        if (titleElement.length > 0) {
            return this.cleanText(titleElement.text());
        }
        return '未知题目';
    }

    /**
     * 提取测试用例
     */
    protected extractTestCases($: Cheerio.CheerioAPI): TestCase[] {
        const testCases: TestCase[] = [];
        const postTitleInput = $('div > div.input > pre');
        const postTitleOutput = $('div > div.output > pre');
        //可能会有多个样例
        postTitleInput.each((index, element) => {
            let input: string = '';
            if (element.children.length > 1) {
                element.children.forEach(child => {
                    input += $(child).text().trim() + '\n';
                });
            } else {
                input = $(element).text().trim();
            }

            console.log(input);
            const output = postTitleOutput.eq(index).text().trim();
            testCases.push({ input, output });
        });
        console.log(testCases);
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
