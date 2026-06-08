export interface HeadingNode {
  level: number;
  title: string;
  content: string[];
  children: HeadingNode[];
}

export interface PrdTocItem {
  id: string;
  level: number;
  title: string;
  children: PrdTocItem[];
}

export function slugifyHeading(title: string) {
  return title
    .toLowerCase()
    .replace(/[`【】]/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildHeadingTree(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const root: HeadingNode = { level: 0, title: 'root', content: [], children: [] };
  const stack: HeadingNode[] = [root];

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, '  ');
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);

    if (headingMatch) {
      const level = headingMatch[1].length;
      const title = headingMatch[2].trim();
      const node: HeadingNode = { level, title, content: [], children: [] };

      while (stack.length > 0 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }

      stack[stack.length - 1].children.push(node);
      stack.push(node);
      continue;
    }

    stack[stack.length - 1].content.push(line);
  }

  return root;
}

function toTocItems(nodes: HeadingNode[]): PrdTocItem[] {
  const items: PrdTocItem[] = [];

  for (const node of nodes) {
    if (node.level === 2 || node.level === 3) {
      items.push({
        id: slugifyHeading(node.title),
        level: node.level,
        title: node.title,
        children: toTocItems(node.children),
      });
      continue;
    }

    items.push(...toTocItems(node.children));
  }

  return items;
}

export function extractPrdToc(markdown: string) {
  const root = buildHeadingTree(markdown);
  return toTocItems(root.children);
}
