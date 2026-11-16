// 适配器接口约定（纯数据，无类型也行，这里只做文档与工厂）
//
// RawItem —— 适配器只负责抓取+解析，不做加工/落库
// {
//   externalId: string,        // 源内唯一（url 或源站 id）
//   title: string,
//   url?: string,
//   publishedAt?: string,      // ISO 日期
//   excerpt?: string,          // 摘要/正文片段
//   extra?: Record<string, any> // 源特有：stars / 播放数 / 封面 / 语言...
// }
//
// SourceAdapter —— collect() 返回 RawItem[]；抛错由 pipeline 捕获降级
// { id: string, collect: (ctx) => Promise<RawItem[]> }

export function defineAdapter(id, collect) {
  return { id, collect };
}
