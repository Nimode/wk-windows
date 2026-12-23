import { eq } from "drizzle-orm";
import type db from "../../database";
import {
  columnTable,
  customFieldDefinitionTable,
  customFieldValueTable,
  projectTable,
  taskTable,
} from "../../database/schema";
import type { ProjectTemplateType } from "../schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const BLANK_PROJECT_COLUMNS = [
  { name: "待处理", slug: "to-do", position: 0, isFinal: false, color: "#64748b" },
  { name: "进行中", slug: "in-progress", position: 1, isFinal: false, color: "#2563eb" },
  { name: "待复核", slug: "in-review", position: 2, isFinal: false, color: "#d97706" },
  { name: "已完成", slug: "done", position: 3, isFinal: true, color: "#16a34a" },
] as const;

export const BIDDING_PROJECT_COLUMNS = [
  { name: "待拆解", slug: "to-breakdown", position: 0, isFinal: false, color: "#64748b" },
  { name: "编写与备料", slug: "drafting", position: 1, isFinal: false, color: "#2563eb" },
  { name: "交叉核对", slug: "cross-review", position: 2, isFinal: false, color: "#d97706" },
  { name: "定稿待投递", slug: "ready-to-submit", position: 3, isFinal: false, color: "#7c3aed" },
  { name: "已开标归档", slug: "archived-done", position: 4, isFinal: true, color: "#16a34a" },
] as const;

export const RND_PROJECT_COLUMNS = [
  { name: "需求待办", slug: "to-do", position: 0, isFinal: false, color: "#64748b" },
  { name: "研发实现", slug: "in-progress", position: 1, isFinal: false, color: "#2563eb" },
  { name: "联调验收", slug: "in-review", position: 2, isFinal: false, color: "#d97706" },
  { name: "已发布", slug: "done", position: 3, isFinal: true, color: "#16a34a" },
] as const;

export async function seedProjectTemplate(
  tx: Transaction,
  {
    projectId,
    userId,
    template = "blank",
  }: {
    projectId: string;
    userId: string;
    template?: ProjectTemplateType;
  },
) {
  if (template === "bidding") {
    await seedBiddingProject(tx, projectId, userId);
    return;
  }

  if (template === "rnd") {
    await seedRndProject(tx, projectId, userId);
    return;
  }

  for (const col of BLANK_PROJECT_COLUMNS) {
    await tx.insert(columnTable).values({
      projectId,
      name: col.name,
      slug: col.slug,
      position: col.position,
      color: col.color,
      isFinal: col.isFinal,
    });
  }
}

async function seedBiddingProject(
  tx: Transaction,
  projectId: string,
  userId: string,
) {
  const columnMap = new Map<string, string>();

  for (const col of BIDDING_PROJECT_COLUMNS) {
    const [inserted] = await tx
      .insert(columnTable)
      .values({
        projectId,
        name: col.name,
        slug: col.slug,
        position: col.position,
        color: col.color,
        isFinal: col.isFinal,
      })
      .returning({ id: columnTable.id, slug: columnTable.slug });
    if (inserted) {
      columnMap.set(inserted.slug, inserted.id);
    }
  }

  const [volumeField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "分册归属",
      type: "dropdown",
      required: true,
      defaultValue: "技术方案",
      options: ["商务资信", "技术方案", "报价文件", "合册与封标"],
      position: 1,
    })
    .returning();

  const [redlineField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "废标红线项",
      type: "boolean",
      required: false,
      defaultValue: "false",
      position: 2,
    })
    .returning();

  const [deadlineField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "开标截止日",
      type: "date",
      required: false,
      defaultValue: null,
      position: 3,
    })
    .returning();

  const [pageCheckedField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "页码与索引已核",
      type: "boolean",
      required: false,
      defaultValue: "false",
      position: 4,
    })
    .returning();

  const now = new Date();
  const bidOpeningDateStr = formatIsoDateOnly(addDays(now, 12));

  const starterTasks = [
    {
      number: 1,
      position: 0,
      status: "to-breakdown",
      priority: "urgent",
      title: "招标文件核心评分表与星号（★）废标条款逐条拆解",
      description: [
        "### 核查要点",
        "- [ ] 提取资格审查项、符合性审查项全部实质性要求",
        "- [ ] 标注全部 `★` 实质性偏离即废标条款与 `▲` 重要扣分项",
        "- [ ] 建立评分项与标书章节页码对照索引表",
      ].join("\n"),
      startOffset: 0,
      dueOffset: 2,
      volume: "商务资信",
      isRedline: "true",
      pageChecked: "false",
    },
    {
      number: 2,
      position: 0,
      status: "drafting",
      priority: "urgent",
      title: "投标保证金汇出凭证与基本户开户许可证核对",
      description: [
        "### 核查要点",
        "- [ ] 确认保证金必须从基本存款账户转出并备注指定项目编号",
        "- [ ] 核查到账截止时间并归档银行电子回单清晰件",
        "- [ ] 附基本存款账户信息证/开户许可证彩色扫描件",
      ].join("\n"),
      startOffset: 1,
      dueOffset: 5,
      volume: "商务资信",
      isRedline: "true",
      pageChecked: "false",
    },
    {
      number: 3,
      position: 1,
      status: "drafting",
      priority: "high",
      title: "法人授权书、近三个月社保证明及同类业绩合同汇编",
      description: [
        "### 核查要点",
        "- [ ] 法人及授权代表身份证正反面在有效期内且签字盖章齐全",
        "- [ ] 项目负责人与团队成员社保证明满足招标时段要求",
        "- [ ] 业绩合同关键页（首页、金额页、签章页）及验收证明完整清晰",
      ].join("\n"),
      startOffset: 1,
      dueOffset: 6,
      volume: "商务资信",
      isRedline: "true",
      pageChecked: "false",
    },
    {
      number: 4,
      position: 2,
      status: "drafting",
      priority: "high",
      title: "技术方案总体架构编写与技术偏离表逐项点对点应答",
      description: [
        "### 核查要点",
        "- [ ] 按照技术评分标准逐条设置独立章节，方便评委快速定位",
        "- [ ] 技术规格偏离表逐项核实证明材料页码，严禁虚假应答或漏项",
        "- [ ] 实施方案、工期甘特图与售后维保承诺完整闭环",
      ].join("\n"),
      startOffset: 2,
      dueOffset: 8,
      volume: "技术方案",
      isRedline: "true",
      pageChecked: "false",
    },
    {
      number: 5,
      position: 0,
      status: "cross-review",
      priority: "urgent",
      title: "开标一览表与分项报价表大小写金额及限价双人交叉复核",
      description: [
        "### 核查要点",
        "- [ ] 总报价严禁超过最高投标限价及各分项最高限价",
        "- [ ] 分项单价乘数量汇总与总价一致，人民币大写字迹零差错",
        "- [ ] 税率、质保期、交付周期与商务条款完全一致",
      ].join("\n"),
      startOffset: 7,
      dueOffset: 10,
      volume: "报价文件",
      isRedline: "true",
      pageChecked: "false",
    },
    {
      number: 6,
      position: 0,
      status: "ready-to-submit",
      priority: "high",
      title: "正副本合册页码核验、骑缝签章及电子标 CA 加密封包测试",
      description: [
        "### 核查要点",
        "- [ ] 目录、评分索引表与正文实际页码逐页对齐无跳页",
        "- [ ] 逐页小签、公章、法人章、骑缝章及密封袋封面信息完整",
        "- [ ] 电子投标文件导入客户端模拟解密通过，U 盘备份齐备",
      ].join("\n"),
      startOffset: 9,
      dueOffset: 11,
      volume: "合册与封标",
      isRedline: "true",
      pageChecked: "false",
    },
  ];

  for (const item of starterTasks) {
    const [createdTask] = await tx
      .insert(taskTable)
      .values({
        projectId,
        number: item.number,
        position: item.position,
        userId,
        title: item.title,
        description: item.description,
        status: item.status,
        columnId: columnMap.get(item.status) ?? null,
        priority: item.priority,
        startDate: addDays(now, item.startOffset),
        dueDate: addDays(now, item.dueOffset),
      })
      .returning({ id: taskTable.id });

    if (!createdTask) continue;

    const fieldValues: Array<{ taskId: string; fieldId: string; value: string }> =
      [];

    if (volumeField) {
      fieldValues.push({
        taskId: createdTask.id,
        fieldId: volumeField.id,
        value: item.volume,
      });
    }
    if (redlineField) {
      fieldValues.push({
        taskId: createdTask.id,
        fieldId: redlineField.id,
        value: item.isRedline,
      });
    }
    if (deadlineField) {
      fieldValues.push({
        taskId: createdTask.id,
        fieldId: deadlineField.id,
        value: bidOpeningDateStr,
      });
    }
    if (pageCheckedField) {
      fieldValues.push({
        taskId: createdTask.id,
        fieldId: pageCheckedField.id,
        value: item.pageChecked,
      });
    }

    if (fieldValues.length > 0) {
      await tx.insert(customFieldValueTable).values(fieldValues);
    }
  }

  await tx
    .update(projectTable)
    .set({
      lastTaskNumber: starterTasks.length,
      description: "标准投标项目全流程跟进看板（含分册归属、废标红线核查及关键节点甘特排期）",
    })
    .where(eq(projectTable.id, projectId));
}

async function seedRndProject(
  tx: Transaction,
  projectId: string,
  userId: string,
) {
  const columnMap = new Map<string, string>();

  for (const col of RND_PROJECT_COLUMNS) {
    const [inserted] = await tx
      .insert(columnTable)
      .values({
        projectId,
        name: col.name,
        slug: col.slug,
        position: col.position,
        color: col.color,
        isFinal: col.isFinal,
      })
      .returning({ id: columnTable.id, slug: columnTable.slug });
    if (inserted) {
      columnMap.set(inserted.slug, inserted.id);
    }
  }

  const [moduleField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "所属模块",
      type: "dropdown",
      required: true,
      defaultValue: "核心功能",
      options: ["需求设计", "核心功能", "界面交互", "测试交付"],
      position: 1,
    })
    .returning();

  const [versionField] = await tx
    .insert(customFieldDefinitionTable)
    .values({
      projectId,
      name: "目标版本",
      type: "text",
      required: false,
      defaultValue: "v1.0",
      position: 2,
    })
    .returning();

  const now = new Date();
  const rndTasks = [
    {
      number: 1,
      position: 0,
      status: "to-do",
      priority: "high",
      title: "核心业务流程与原型交互方案评审",
      description: "梳理关键交互路径与边界条件，冻结本期功能范围。",
      module: "需求设计",
      startOffset: 0,
      dueOffset: 3,
    },
    {
      number: 2,
      position: 0,
      status: "in-progress",
      priority: "high",
      title: "核心数据模型与业务接口开发自测",
      description: "完成关键模块编码、异常处理与本地单元测试。",
      module: "核心功能",
      startOffset: 2,
      dueOffset: 7,
    },
    {
      number: 3,
      position: 0,
      status: "in-review",
      priority: "medium",
      title: "全流程回归验证与交付物归档",
      description: "核验各项验收指标，整理发布说明与操作手册。",
      module: "测试交付",
      startOffset: 6,
      dueOffset: 10,
    },
  ];

  for (const item of rndTasks) {
    const [createdTask] = await tx
      .insert(taskTable)
      .values({
        projectId,
        number: item.number,
        position: item.position,
        userId,
        title: item.title,
        description: item.description,
        status: item.status,
        columnId: columnMap.get(item.status) ?? null,
        priority: item.priority,
        startDate: addDays(now, item.startOffset),
        dueDate: addDays(now, item.dueOffset),
      })
      .returning({ id: taskTable.id });

    if (!createdTask) continue;

    if (moduleField) {
      await tx.insert(customFieldValueTable).values({
        taskId: createdTask.id,
        fieldId: moduleField.id,
        value: item.module,
      });
    }
    if (versionField) {
      await tx.insert(customFieldValueTable).values({
        taskId: createdTask.id,
        fieldId: versionField.id,
        value: "v1.0",
      });
    }
  }

  await tx
    .update(projectTable)
    .set({
      lastTaskNumber: rndTasks.length,
      description: "研发迭代需求拆解、开发排期与验收闭环看板",
    })
    .where(eq(projectTable.id, projectId));
}
