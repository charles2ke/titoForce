import type { Translation } from '../../index.ts';

export default {
  title: 'オペレーターコンソール',
  subtitle: 'このサーバー上のすべての組織と、その Sandbox です。',
  badge: 'オペレーター',
  signedInAs: '{name}としてログイン中',

  signIn: {
    subtitle: 'オペレーターアカウントでログインして、このサーバー上の組織を管理します。',
    noAccount: 'オペレーターアカウントは、サーバー上で {command} を実行して追加します。',
    organization: '組織にログイン',
  },

  newOrganization: '新規組織',
  hint: '組織で作業するには、組織を開いて、その組織のアカウントでログインしてください。',
  organizations: { other: '{count} 個の組織' },
  sandboxes: { other: '{count} 個の Sandbox' },

  columns: {
    organization: '組織',
    type: '種類',
    status: '状況',
    created: '作成日',
  },

  types: {
    production: '本番',
    developer: '開発用 Sandbox',
    full: 'フルコピー Sandbox',
  },

  default: 'デフォルト',

  status: {
    active: '有効',
    provisioning: '準備中…',
    refreshing: '更新中…',
    suspended: '停止中',
    failed: '失敗',
  },

  actions: {
    open: '開く',
    more: '{name}のその他の操作',
    suspend: '停止',
    resume: '再開',
    delete: '削除',
  },

  suspend: {
    title: '{name}を停止しますか？',
    message: '再開するまで、誰もこの組織にログインしたり、この組織を使用したりできなくなります。データは保持されます。',
    confirm: '停止',
    done: '{name}を停止しました',
  },

  resume: {
    done: '{name}を再開しました',
  },

  delete: {
    title: '{name}を削除しますか？',
    message: 'この組織のデータベースが、すべてのユーザー、設定、レコードとともに完全に削除されます。この操作は元に戻せません。',
    sandboxes: { other: 'この組織の Sandbox（{count} 個）も削除されます。' },
    typeToConfirm: '確認のため、{id} と入力してください',
    confirm: '組織を削除',
    done: '{name}を削除しました',
  },

  create: {
    title: '新規組織',
    administrator: '管理者',
    defaultAdminName: '管理者',
    passwordHelp: '空欄にすると自動で生成されます。8 文字以上で入力してください。',
    demo: 'サンプルレコードを追加して機能を試せるようにする',
    sampleLogins: '共有のデモ用パスワードで、誰でもサンプルユーザーとしてログインできるようにする',
    creating: 'データベースを作成しています。数秒かかります。サンプルレコードを追加する場合は、さらに時間がかかります。',
    submit: '組織を作成',
  },

  created: {
    title: '{name}の準備ができました',
    message: '次のログイン情報を組織の管理者に送ってください。',
    address: 'ログイン URL',
    passwordOnce: '今すぐパスワードをコピーしてください。再表示されません。',
    passwordChosen: '管理者は、入力したパスワードでログインします。',
    open: '組織を開く',
  },
} satisfies Translation['operator'];
