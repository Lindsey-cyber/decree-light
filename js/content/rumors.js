// 流言措辞
// Prose drafted with DeepSeek; mechanics designed/edited by hand. See docs/SPEC.md.
window.DATA = window.DATA || {};
DATA.rumors = {
  tags: {
    gift: '你替{subject}在太后跟前讨了体面。',
    tryst: '你夜里与{subject}在夹道见了面。',
    punish: '你在太后跟前给{subject}使了绊子。',
    exile: '你把{subject}的名字写进出京的单子。',
    cover_for: '你在太后跟前替{subject}遮掩。',
    betray: '你把{subject}的底细透给了旁人。',
    bribe: '你收了{subject}递来的银票。',
    affair: '你与{subject}不清不楚。',
    plot: '你在算计{subject}，要他再起不来。',
    side_with: '你站了{subject}这一边。',
    north: '你把{subject}往北境推。',
  },
  heard: [
    '{hearer}听后，把茶盏轻轻搁下了。',
    '{hearer}问身边的人，是不是真的。',
    '{hearer}让人打听，消息从哪起的。',
    '{hearer}冷笑了一声，没说话。',
    '{hearer}那边，已经有人递了话。',
  ],
  vague: [
    '……宫里有人在传你的事，你的耳目探不清是谁。',
    '你只听说，有人在背后嚼你的名字，但不知是谁。',
    '风里夹着半句闲话，待你细听，又没了。',
    '你的宫女说，看见人影在廊下一闪，像是去传话的。',
  ],
};
