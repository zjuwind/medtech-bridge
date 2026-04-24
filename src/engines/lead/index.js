/**
 * 线索识别引擎
 *
 * 功能：
 * - 从用户评论/留言中识别意向
 * - 自动分类：医生/代理商/出海/其他
 * - 意向强度评分（0-100）
 * - 关键信息提取
 */

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

class LeadIdentificationEngine {
  constructor() {
    this.litellmBaseUrl = process.env.LITELLM_BASE_URL;
    this.litellmApiKey = process.env.LITELLM_API_KEY;

    // 识别规则库
    this.rules = {
      doctor: {
        keywords: ['手术', '临床', '科室', '医院', '试用', '患者', '病例', '主任', '医师', '医生'],
        patterns: [
          /\b(主任|副主任|主治|住院)医师\b/,
          /\b(外科|内科|妇科|儿科|骨科)\b/,
          /\b(三甲|二甲|医院|卫生院)\b/,
        ],
        scoreWeights: {
          title: 30, // 职称
          hospital: 25, // 医院级别
          experience: 20, // 临床经验
          intent: 25, // 意向强度
        },
      },
      distributor: {
        keywords: ['代理', '区域', '渠道', '合作', '经销', '代理商', '分销', '招商', '加盟'],
        patterns: [
          /\b(代理|经销|分销|渠道)\b/,
          /\b(区域|省|市|县)\b/,
          /\b(医疗器械|耗材|设备)\b/,
        ],
        scoreWeights: {
          experience: 35, // 行业经验
          resources: 30, // 渠道资源
          region: 15, // 区域覆盖
          intent: 20, // 意向强度
        },
      },
      overseas: {
        keywords: ['出口', '海外', '认证', '国际', 'FDA', 'CE', '出海', '国外', '外贸'],
        patterns: [
          /\b(FDA|CE|ISO)\b/,
          /\b(出口|进口|外贸)\b/,
          /\b(美国|欧洲|东南亚|中东|非洲)\b/,
        ],
        scoreWeights: {
          certification: 30, // 认证经验
          channels: 35, // 海外渠道
          market: 15, // 目标市场
          intent: 20, // 意向强度
        },
      },
    };
  }

  /**
   * 识别线索类型和意向强度
   */
  async identifyLead(message, userInfo = {}) {
    // 1. 基于规则的初步分类
    const ruleBasedResult = this.ruleBasedClassification(message);

    // 2. 基于LLM的深度分析
    const llmResult = await this.llmBasedAnalysis(message, userInfo);

    // 3. 融合结果
    const finalResult = this.mergeResults(ruleBasedResult, llmResult);

    return finalResult;
  }

  /**
   * 基于规则的分类
   */
  ruleBasedClassification(message) {
    const scores = {
      doctor: 0,
      distributor: 0,
      overseas: 0,
      other: 0,
    };

    // 关键词匹配
    for (const [type, config] of Object.entries(this.rules)) {
      for (const keyword of config.keywords) {
        if (message.includes(keyword)) {
          scores[type] += 10;
        }
      }

      // 正则匹配
      for (const pattern of config.patterns) {
        if (pattern.test(message)) {
          scores[type] += 15;
        }
      }
    }

    // 找出最高分类型
    const maxScore = Math.max(...Object.values(scores));
    const leadType = Object.keys(scores).find(key => scores[key] === maxScore);

    return {
      type: maxScore > 20 ? leadType : 'other',
      confidence: Math.min(maxScore / 100, 1),
      scores,
    };
  }

  /**
   * 基于LLM的深度分析
   */
  async llmBasedAnalysis(message, userInfo) {
    const prompt = `你是一个专业的线索识别专家。请分析以下用户消息，判断用户类型和意向强度。

用户消息：
${message}

用户信息：
${JSON.stringify(userInfo, null, 2)}

请按以下JSON格式返回分析结果：
{
  "type": "doctor|distributor|overseas|other",
  "confidence": 0.0-1.0,
  "intentScore": 0-100,
  "reasoning": "分析理由",
  "extractedInfo": {
    "name": "姓名（如果提到）",
    "title": "职位/职称（如果提到）",
    "organization": "单位/医院/公司（如果提到）",
    "location": "地区（如果提到）",
    "contact": "联系方式（如果提到）",
    "needs": "具体需求"
  },
  "tags": ["标签1", "标签2"],
  "nextAction": "建议的下一步行动"
}

分类标准：
- doctor: 医生，关注临床应用、手术技术、产品试用
- distributor: 代理商，关注区域代理、渠道合作、商业模式
- overseas: 出海渠道，关注国际认证、海外市场、跨境贸易
- other: 其他类型或无明确意向

只返回JSON，不要其他内容。`;

    try {
      const response = await axios.post(
        `${this.litellmBaseUrl}/chat/completions`,
        {
          model: 'claude-sonnet-4',
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          max_tokens: 1000,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.litellmApiKey}`,
          },
        }
      );

      const content = response.data.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('LLM返回格式错误');
      }
    } catch (error) {
      console.error('LLM分析失败:', error.message);
      return null;
    }
  }

  /**
   * 融合规则和LLM结果
   */
  mergeResults(ruleResult, llmResult) {
    if (!llmResult) {
      return {
        ...ruleResult,
        intentScore: ruleResult.confidence * 50,
        extractedInfo: {},
        tags: [],
        nextAction: '需要进一步跟进',
      };
    }

    // 如果两者分类一致，提高置信度
    const finalType = ruleResult.type === llmResult.type
      ? ruleResult.type
      : (llmResult.confidence > ruleResult.confidence ? llmResult.type : ruleResult.type);

    const finalConfidence = ruleResult.type === llmResult.type
      ? Math.min((ruleResult.confidence + llmResult.confidence) / 2 + 0.2, 1)
      : Math.max(ruleResult.confidence, llmResult.confidence);

    return {
      type: finalType,
      confidence: finalConfidence,
      intentScore: llmResult.intentScore,
      reasoning: llmResult.reasoning,
      extractedInfo: llmResult.extractedInfo,
      tags: llmResult.tags,
      nextAction: llmResult.nextAction,
      ruleScores: ruleResult.scores,
    };
  }

  /**
   * 计算线索评分
   */
  calculateLeadScore(leadData) {
    const { type, intentScore, extractedInfo } = leadData;

    if (type === 'other') {
      return intentScore * 0.5;
    }

    const weights = this.rules[type]?.scoreWeights || {};
    let score = intentScore * (weights.intent || 20) / 100;

    // 根据提取的信息加分
    if (extractedInfo.title) score += weights.title || 0;
    if (extractedInfo.organization) score += weights.hospital || weights.experience || 0;
    if (extractedInfo.location) score += weights.region || weights.market || 0;
    if (extractedInfo.contact) score += 15; // 留联系方式加分

    return Math.min(score, 100);
  }

  /**
   * 批量识别
   */
  async batchIdentify(messages) {
    const results = [];

    for (const msg of messages) {
      try {
        const result = await this.identifyLead(msg.content, msg.userInfo);
        result.leadScore = this.calculateLeadScore(result);
        results.push({
          messageId: msg.id,
          openId: msg.openId,
          ...result,
        });
      } catch (error) {
        console.error(`识别失败 [${msg.id}]:`, error.message);
        results.push({
          messageId: msg.id,
          openId: msg.openId,
          type: 'other',
          confidence: 0,
          intentScore: 0,
          leadScore: 0,
          error: error.message,
        });
      }
    }

    return results;
  }
}

export default LeadIdentificationEngine;

// CLI测试
if (import.meta.url === `file://${process.argv[1]}`) {
  const engine = new LeadIdentificationEngine();

  const testMessages = [
    {
      id: '1',
      openId: 'test001',
      content: '我是某三甲医院外科主任，对你们的缝合器很感兴趣，能否提供试用？',
      userInfo: { nickname: '张医生' },
    },
    {
      id: '2',
      openId: 'test002',
      content: '我在做医疗器械代理，想了解一下你们的区域代理政策',
      userInfo: { nickname: '李总' },
    },
    {
      id: '3',
      openId: 'test003',
      content: '请问你们的产品有FDA认证吗？我们在做东南亚市场',
      userInfo: { nickname: 'Wang' },
    },
  ];

  console.log('开始测试线索识别引擎...\n');

  engine.batchIdentify(testMessages).then(results => {
    console.log('识别结果：');
    console.log(JSON.stringify(results, null, 2));
  });
}
