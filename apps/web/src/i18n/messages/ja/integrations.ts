import type { Translation } from '../../index.ts';

export default {
  provider: { google: 'Google', microsoft: 'Microsoft 365', imap: 'IMAP メールボックス', ics: 'カレンダーアドレス' },
  calendar: { google: 'Google カレンダー', microsoft: 'Outlook カレンダー', imap: 'カレンダー', ics: '購読カレンダー' },
  direction: { inbound: '受信', outbound: '発信' },
  emailStatus: { sent: '送信済み', received: '受信', logged: '記録済み' },
  smsStatus: { queued: '送信中', sent: '送信済み', delivered: '配信済み', undelivered: '未配信', failed: '送信失敗', received: '受信' },
  tracking: {
    label: 'トラッキング',
    opened: { other: '開封 {count} 回' },
    notOpened: '未開封',
    lastOpened: '最終開封：{when}',
    clicks: { other: 'クリック {count} 回' },
    links: 'クリックされたリンク',
    estimate: '開封数は推定値です。メールアプリによっては、誰も読んでいなくても画像を読み込むものや、画像をブロックするものがあります。',
  },
  from: '差出人: {sender}',
  to: '宛先: {recipients}',
  liveCall: { queued: '発信中', ringing: '呼び出し中', inProgress: '通話中' },
  callOutcome: { connected: '通話済み', leftVoicemail: '留守電を残した', noAnswer: '応答なし', busy: '話し中', wrongNumber: '番号違い' },
  attendees: { other: '出席者 {count} 人' },
  size: { bytes: '{n} B', kb: '{n} KB', mb: '{n} MB' },
  readError: '「{name}」を読み込めませんでした',
} satisfies Translation['integrations'];
