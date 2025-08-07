import { OJParser, ParseResult, ProblemInfo, TestCase } from './base';

/**
 * 洛谷平台解析器
 */
export class LuoguParser extends OJParser {
    readonly platformName = '洛谷';

    readonly urlPatterns = [
        /^https?:\/\/www\.luogu\.com\.cn\/problem\/[A-Z]+\d+$/,
        /^https?:\/\/www\.luogu\.org\/problem\/[A-Z]+\d+$/
    ];


    /**
     * 解析洛谷题目页面
     */
    async parse(url: string): Promise<ParseResult> {
        try {
            const html = await this.fetchPage(url);
            const jsonData = this.extractJsonData(html);
            if (!jsonData) {
                return {
                    success: false,
                    error: '无法从页面中提取JSON数据'
                };
            }

            const problemInfo = this.extractProblemInfo(jsonData, url);
            return {
                success: true,
                data: problemInfo
            };
        } catch (error) {
            //console.error('解析洛谷题目失败:', error);
            return {
                success: false,
                error: `解析洛谷题目失败: ${error}`
            };
        }
    }


    /*
    *获取json数据
    */
    private extractJsonData(html: string): any {
        const jsonPattern = /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/i;
        const match = html.match(jsonPattern);
        if (match && match[1]) {
            try {
                // unicode解码
                const jsonString = match[1]
                    .replace(/\\u([\dA-Fa-f]{4})/g, (_, grp) => String.fromCharCode(parseInt(grp, 16)))
                    .replace(/&quot;/g, '"')
                    .replace(/&amp;/g, '&')
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>');
                console.log(jsonString);
                return JSON.parse(jsonString);
            } catch (error) {
                console.error('JSON解析失败:', error);
            }
        }
        return null;
    }
    /**
     * 提取题目信息
     */
    private extractProblemInfo(jsonData: any, url: string): ProblemInfo {
        const title = this.extractTitle(jsonData);
        // const testCases = this.extractTestCases(jsonData);
        // const timeLimit = this.extractTimeLimit(jsonData);
        // const memoryLimit = this.extractMemoryLimit(jsonData);
        // const difficulty = this.extractDifficulty(jsonData);
        // const tags = this.extractTags(jsonData);
        const testCases = this.extractTestCases(jsonData);
        return {
            title,
            url,
            // timeLimit,
            // memoryLimit,
            // difficulty,
            // tags,
            testCases
        };
    }

    /**
     * 提取题目标题
     */
    private extractTitle(jsonData: any): string {
        // 尝试多种可能的标题提取方式
        const title: string = jsonData.data?.problem?.title || '未知题目';
        console.log(jsonData.data.problem);
        return title.trim();
    }

    /**
     * 提取测试用例
     */
    protected extractTestCases(jsonData: any): TestCase[] {
        const testCases: TestCase[] = [];

        // 洛谷的样例通常在特定的div或pre标签中
        //return testCases;
        const sampleData = jsonData.data?.problem?.samples;
        if (sampleData && Array.isArray(sampleData)) {
            for (const sample of sampleData) {
                const input = this.cleanSampleText(sample[0] || '');
                const output = this.cleanSampleText(sample[1] || '');
                testCases.push({ input, output });
            }
        }
        // 如果没有找到标准样例，尝试其他方法
        if (testCases.length === 0) {
            testCases.push(...this.extractFallbackSamples('html'));
        }

        return testCases;
    }

    /**
     * 清理样例文本
     */
    private cleanSampleText(text: string): string {
        return text
            .replace(/<[^>]*>/g, '') // 移除HTML标签
            .replace(/&nbsp;/g, ' ') // 替换空格实体
            .replace(/&lt;/g, '<')   // 替换小于号
            .replace(/&gt;/g, '>')   // 替换大于号
            .replace(/&amp;/g, '&')  // 替换&符号
            .trim();
    }

    /**
     * 备用样例提取方法
     */
    private extractFallbackSamples(html: string): TestCase[] {
        // 这里可以实现更复杂的样例提取逻辑
        // 比如通过API调用、解析JSON数据等

        // 临时返回一个示例样例
        return [{
            input: "// 从洛谷页面解析的样例\n// 请检查页面格式是否有变化",
            output: "// 样例输出",
            description: "解析失败的备用样例"
        }];
    }

    /**
     * 提取时间限制
     */
    private extractTimeLimit(html: string): string {
        const match = html.match(/时间限制[：:]\s*(\d+(?:\.\d+)?)\s*s/i);
        return match ? `${match[1]}s` : '';
    }

    /**
     * 提取内存限制
     */
    private extractMemoryLimit(html: string): string {
        const match = html.match(/内存限制[：:]\s*(\d+(?:\.\d+)?)\s*MB/i);
        return match ? `${match[1]}MB` : '';
    }

    /**
     * 提取难度
     */
    private extractDifficulty(html: string): string {
        const difficultyMatch = html.match(/难度[：:]\s*([^<\n]+)/i);
        return difficultyMatch ? this.cleanText(difficultyMatch[1]) : '';
    }

    /**
     * 提取标签
     */
    private extractTags(html: string): string[] {
        const tags: string[] = [];
        const tagPattern = /class="tag"[^>]*>([^<]+)<\/[^>]+>/gi;
        let match;

        while ((match = tagPattern.exec(html)) !== null) {
            tags.push(this.cleanText(match[1]));
        }

        return tags;
    }
}