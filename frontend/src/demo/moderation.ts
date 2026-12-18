// A flag is attached to its exact target. Never resolve a parent just because a reply was flagged.
export interface ModerationTarget {
  id: string;
  flagged?: boolean;
  flagReason?: string;
  flagDetail?: string;
  hiddenByModerator?: boolean;
}
export interface ModeratableTopic extends ModerationTarget {
  title: string;
  body: string;
  comments?: (ModerationTarget & { text: string })[];
}
export interface ModerationItem {
  key: string; kind: "Topik" | "Komentar"; topicId: string; target: ModerationTarget;
  title: string; body: string;
}
export function moderationQueue(topics: ModeratableTopic[] = []): ModerationItem[] {
  const queue: ModerationItem[] = [];
  for (const topic of topics) {
    if (topic.hiddenByModerator) continue;
    if (topic.flagged) queue.push({
      key: topic.id, kind: "Topik", topicId: topic.id, target: topic, title: topic.title, body: topic.body
    });
    for (const comment of topic.comments || []) {
      if (comment.flagged && !comment.hiddenByModerator) queue.push({
        key: topic.id + "/" + comment.id, kind: "Komentar", topicId: topic.id,
        target: comment, title: "Komentar pada " + topic.title, body: comment.text
      });
    }
  }
  return queue;
}

export function visibleCommentCount(comments: { id: string; hiddenByModerator?: boolean }[] = []) {
  return comments.filter(c => !c.hiddenByModerator).length;
}
