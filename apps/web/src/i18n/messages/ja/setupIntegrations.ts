import type { Translation } from '../../index.ts';

export default {
  title: '連携',
  subtitle: 'メール、カレンダー、電話、SMS、ファイル。プロバイダーはサーバーの環境変数で設定します。',
  intro: '各ユーザーは {link} で、自分のメールボックスとカレンダーの接続、電話番号の追加、カレンダーリンクの取得を行います。',
  settingsLink: '個人設定',
  setWith: '環境変数：',
  configured: '設定済み',
  notConfigured: '未設定',

  server: {
    title: 'サーバー',
    secretKeySet: 'シークレットキー設定済み',
    noSecretKey: 'シークレットキー未設定',
    publicAddress: '公開アドレス',
    publicAddressHelp:
      'Google と Microsoft でのサインイン、カレンダーリンク、電話と SMS の Webhook はこのアドレスを使用します。そのため、ユーザーやプロバイダーが titoForce にアクセスするときのアドレスを指定する必要があります。',
    noSecretKeyWarning:
      '接続済みアカウントのパスワードとトークンは、データベースに保存されたキーで暗号化されます。データベースのコピーだけでそれらが漏洩しないよう、シークレットキーを設定してください。本番環境では、設定するまでアカウントを接続できません。',
  },

  relay: {
    title: 'メールリレー',
    on: 'メールボックスを接続していないユーザーは {from} から送信し、返信は各自のアドレスに届きます。',
    off: 'リレーがない場合、titoForce からメールを送信できるのはメールボックスを接続したユーザーだけです。メールの記録は引き続き全員が行えます。',
  },

  sync: {
    title: '同期とファイル',
    interval: {
      other: '接続済みアカウントは {count} 分ごとに同期されます。ファイルのサイズは 1 件あたり最大 {size} です。',
    },
    manual: '自動同期はオフです。各ユーザーが手動でアカウントを同期します。ファイルのサイズは 1 件あたり最大 {size} です。',
  },

  google: {
    help: 'Gmail と Google カレンダー。Google Cloud で Gmail API と Google Calendar API を有効にし、種類が「ウェブ アプリケーション」の OAuth クライアントを次のリダイレクト URI で作成してください。',
    redirect: 'Google のリダイレクト URI',
    verification:
      'titoForce は Gmail の読み取りを要求しますが、これは Google が制限付きスコープとして扱う権限です。OAuth アプリが Google Workspace の内部アプリでない限り、ほかのユーザーが接続できるようにするには Google による確認が必要です。',
  },

  microsoft: {
    help: 'Microsoft Graph 経由の Outlook のメールと予定表。Microsoft Entra ID で、クライアント シークレットと次の Web リダイレクト URI を設定したアプリを登録してください。',
    redirect: 'Microsoft のリダイレクト URI',
    permissions:
      '委任されたアクセス許可：User.Read、Mail.Read、Mail.Send、Calendars.ReadWrite、offline_access。TITO_MICROSOFT_TENANT にテナント ID を設定しない場合、アプリは任意の組織ディレクトリ内のアカウントを受け入れる必要があります。',
  },

  telephony: {
    title: '電話と SMS',
    on: '通話と SMS には {provider} を使用します。クリック発信では、まず本人の電話が呼び出され、本人が 1 を押すと顧客につながります。設定された番号への着信は、発信者のレコードの所有者の電話で鳴ります。不明な発信者からの着信と、電話番号が未登録の所有者宛ての着信は、最初の管理者に転送されます。',
    off: 'クリック発信、着信の記録、SMS を利用するには、Twilio または Telnyx を設定してください。設定しない場合、各ユーザーが通話と SMS を手動で記録します。',
    smsOn:
      'SMS はオンです。送受信した SMS は「SMS」活動として記録されます。返信は、その番号へ最後に SMS を送信した際のレコード（またはその番号を持つレコード）に、送信したユーザーの活動として記録されます。「STOP」と返信した番号には、「START」と返信するまで SMS を送信しません。',
    smsOff: 'SMS はオフになっています（TITO_SMS=false）。',
    a2p: '米国では、A2P 10DLC に登録されていないローカル番号からの SMS は通信事業者によってブロックされます。顧客に SMS を送信する前に、プロバイダーでブランドとキャンペーンを登録してください。',
  },

  twilio: {
    number: '電話番号：{number}',
    webhook: '番号の「A call comes in」Webhook（HTTP POST）',
    webhookLabel: 'Twilio 音声 Webhook',
    smsWebhook: '番号の「A message comes in」Webhook（HTTP POST）',
    smsWebhookLabel: 'Twilio メッセージング Webhook',
    signature: 'titoForce は各通話と SMS のステータスコールバックを自動で設定します。リクエストは、公開アドレスを含む Twilio の署名で検証されます。',
  },

  telnyx: {
    help: '番号を、次の URL（HTTP POST）を設定した「TeXML application」に割り当ててください。SMS を使用する場合は、下の受信 Webhook（API v2）を設定した「messaging profile」にも割り当ててください。',
    voiceWebhook: '「TeXML application」の音声 URL',
    statusWebhook: '「TeXML application」のステータスコールバック URL',
    smsWebhook: '「messaging profile」の受信 Webhook URL',
    signature:
      'リクエストは、アカウントの「Public key」（Account Settings › Keys & Credentials）を使用して、Telnyx の Ed25519 署名で検証されます。送信から 5 分を超えたリクエストは拒否されます。',
  },

  tracking: {
    title: 'メールの開封とクリックのトラッキング',
    help: 'オンにすると、ユーザーは titoForce から送信するメールをトラッキングできます。メールに埋め込んだ小さな画像で開封を記録し、リンクは titoForce を経由させてクリックを記録します。開封とクリックは、活動タイムラインの該当するメールに表示されます。',
    accuracy:
      '開封数は推定値です。メールアプリによっては、画像を事前に読み込むもの（Apple の「メールプライバシー保護」など）や、画像をブロックするものがあるため、読まれていないメールが開封済みと表示されたり、読まれたメールに開封が記録されなかったりすることがあります。',
    privacy: 'トラッキングでは受信者の個人データを処理します。法的根拠があることを確認し、法律で義務付けられている場合は受信者に通知してください。',
    toggle: '開封とクリックのトラッキングを許可',
    turnedOn: 'メールのトラッキングをオンにしました',
    turnedOff: 'メールのトラッキングをオフにしました',
  },

  files: {
    title: 'ファイルの保存先',
    databaseBadge: 'データベース',
    database: '新しいファイルはデータベースに保存されます。代わりに Amazon S3 や、MinIO、Cloudflare R2 などの S3 互換サービスに保存するには、TITO_FILE_STORAGE=s3 とバケットを設定してください。',
    s3: '新しいファイルは {service} のバケット {bucket} に保存されます。ダウンロードは titoForce を経由するため、バケットを公開する必要はありません。',
    table: '保存済みのファイル',
    inDatabase: 'データベース内のファイル',
    inS3: 'S3 内のファイル',
    move: '保存先の変更は新しいファイルにのみ適用されます。保存済みのファイルは元の場所に残り、引き続き利用できます。',
    moveCommand: '移動するには、サーバーで {command} を実行してください。',
  },

  accounts: {
    title: '接続済みアカウント',
    empty: 'メールボックスやカレンダーを接続したユーザーはまだいません。',
    table: 'プロバイダー別の接続済みアカウント',
    provider: 'プロバイダー',
    accounts: 'アカウント数',
    failing: '同期エラーあり',
  },
} satisfies Translation['setupIntegrations'];
