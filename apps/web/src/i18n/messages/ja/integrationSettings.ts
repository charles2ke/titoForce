import type { Translation } from '../../index.ts';

export default {
  connected: '「{account}」を接続しました',
  notConnected: 'アカウントを接続できませんでした。',

  sending: {
    account: 'titoForce から送信するメールは {from} から送信されます。',
    relay: 'titoForce から送信するメールは、あなたに代わって {from} から送信され、返信は {replyTo} に届きます。自分のアドレスから送信するには、メールボックスを接続してください。',
    log: 'titoForce からメールを送信するには、メールボックスを接続してください。それまでは、ほかの場所で送信したメールを記録できます。',
  },

  accounts: {
    title: 'メールとカレンダー',
    list: '接続済みアカウント',
    help: 'titoForce は、取引先責任者、リード、取引先とのメールをそれぞれの活動タイムラインに記録し、カレンダーからそれらとの会議をインポートします。新しいメールボックスは過去 2 週間分を、カレンダーは 1 か月前から 3 か月先までを読み込みます。',
    helpInterval: {
      other:
        'titoForce は、取引先責任者、リード、取引先とのメールをそれぞれの活動タイムラインに記録し、カレンダーからそれらとの会議をインポートします（{count} 分ごとに確認）。新しいメールボックスは過去 2 週間分を、カレンダーは 1 か月前から 3 か月先までを読み込みます。',
    },
    connectGoogle: 'Google を接続',
    connectMicrosoft: 'Microsoft 365 を接続',
    connectImap: 'メールボックスを接続（IMAP）',
    subscribeCalendar: 'カレンダーを購読',
  },

  account: {
    status: {
      syncing: '同期中…',
      needsAttention: '対応が必要',
      lastSyncFailed: '前回の同期に失敗',
      waiting: '同期待ち',
      sending: 'メール送信に使用中',
    },
    synced: '最終同期：{time}',
    logEmails: 'メールを記録',
    importMeetings: '会議をインポート',
    reconnect: '再接続',
    syncNow: '今すぐ同期',
    syncNowLabel: '{account}を今すぐ同期',
    more: '{account}のその他のアクション',
    editSettings: '設定を編集',
    signInAgain: '再度サインイン',
    disconnect: '接続を解除',
    disconnectTitle: '「{account}」の接続を解除しますか？',
    disconnectMessage: 'titoForce はこのアカウントの同期を停止し、保存されている認証情報を削除します。記録済みのメールと会議は各レコードに残ります。',
    disconnected: '「{account}」の接続を解除しました',
    inbox: '共有受信トレイ：{name}',
    inboxManagedAdmin: 'このメールボックスは共有受信トレイです。メールは共有受信トレイの設定に従って記録されます（{link}で変更できます）。',
    inboxSetupLink: '設定 › 共有受信トレイ',
    inboxManaged: 'このメールボックスは共有受信トレイです。メールは共有受信トレイの設定に従って記録されます（設定は管理者が「設定」で変更します）。',
  },

  sync: {
    done: '{account}：{summary}',
    emails: { other: 'メール {count} 件を記録' },
    meetings: { other: '会議 {count} 件をインポート' },
    meetingsUpdated: { other: '{meetings}、{count} 件を更新' },
    both: '{emails}、{meetings}',
    nothing: '同期する項目はありません',
  },

  unmatched: {
    label: '不明な差出人からのメール',
    ignore: '無視する',
    lead: 'リードを作成',
    case: 'ケースを作成',
  },

  imap: {
    title: 'メールボックスを接続',
    editTitle: '{account}の編集',
    form: 'メールボックスの設定',
    intro:
      'IMAP に対応したメールボックスであれば利用できます。titoForce は保存する前にサーバーへのサインインを確認します。Gmail、iCloud、Yahoo など多くのプロバイダーでは、通常のパスワードではなくアプリ パスワードが必要です。',
    address: 'メールアドレス',
    keepPassword: '保存済みのパスワードを変更しない場合は空欄のままにしてください。',
    username: 'ユーザー名',
    usernameHelp: 'メールアドレスと異なる場合のみ入力してください。',
    incoming: '受信メール（IMAP）',
    imapServer: 'IMAP サーバー',
    imapPort: 'IMAP ポート',
    outgoing: '送信メール（SMTP）',
    smtpServer: 'SMTP サーバー',
    smtpPort: 'SMTP ポート',
    smtpHelp:
      'このメールボックスからメールを送信するための設定です。メールの記録だけを行う場合は空欄にしてください。SSL/TLS を使用しない場合（通常はポート 587）、接続は STARTTLS で暗号化されます。',
    logEmails: '取引先責任者とのメールを記録',
    connect: '接続',
    updated: '「{account}」を更新しました',
  },

  ics: {
    title: 'カレンダーを購読',
    form: 'カレンダーの購読',
    intro:
      'カレンダーの iCal 形式の非公開アドレスを貼り付けてください。Google カレンダーでは「設定 › 対象のカレンダー › カレンダーの統合」、Outlook では「設定 › 予定表 › 共有予定表 › 予定表を公開する」にあります。titoForce はこのアドレスを定期的に読み込み、取引先責任者との会議を活動タイムラインに追加します。カレンダーに予定を追加することはできません。',
    url: 'カレンダーアドレス',
    urlPlaceholder: 'https://… または webcal://…',
    nameHelp: '任意（例：「仕事用カレンダー」）。省略すると、カレンダーの提供元のウェブサイト名になります。',
    subscribe: '購読',
    subscribed: '「{account}」を購読しました',
  },

  phone: {
    title: '電話',
    label: 'あなたの電話番号',
    help: '国際形式で入力してください（例：+1 415 555 0100）。',
    twilio:
      'レコードで「発信」をクリックすると、titoForce はまずこの電話を呼び出し、その後相手につなぎます。あなたが所有するレコードの相手から {number} への着信も、この電話で鳴ります。',
    twilioNoNumber:
      'レコードで「発信」をクリックすると、titoForce はまずこの電話を呼び出し、その後相手につなぎます。あなたが所有するレコードの相手から会社の番号への着信も、この電話で鳴ります。',
    off: 'このサーバーでは titoForce からの発信が設定されていません。通話は引き続き手動で記録できます。',
    saved: '電話番号を保存しました',
    removed: '電話番号を削除しました',
  },

  feed: {
    title: 'カレンダーリンク',
    help: 'Google カレンダー、Outlook、Apple のカレンダーで titoForce の会議・通話・タスクを購読できます。カレンダーアプリは独自のスケジュールで購読を更新するため、数時間おきにしか更新されないこともよくあります。',
    copyNow: '今すぐコピーしてください。このリンクは一度しか表示されません。リンクを知っている人は誰でもあなたの予定を見ることができます。',
    on: 'オン',
    active: 'リンクは有効です。セキュリティのため、再表示はされません。',
    create: 'カレンダーリンクを作成',
    renew: '新しいリンクを作成',
    renewTitle: '新しいリンクを作成しますか？',
    renewMessage: '現在のリンクは使えなくなります。このリンクを購読しているカレンダーは、新しいリンクを購読するまで更新されません。',
    turnOff: 'オフにする',
    turnOffTitle: 'カレンダーリンクをオフにしますか？',
    turnOffMessage: 'このリンクを購読しているカレンダーは更新されなくなります。',
    turnedOff: 'カレンダーリンクをオフにしました',
  },
} satisfies Translation['integrationSettings'];
