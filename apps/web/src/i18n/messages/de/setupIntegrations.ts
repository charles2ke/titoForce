import type { Translation } from '../../index.ts';

export default {
  title: 'Integrationen',
  subtitle: 'E-Mail, Kalender, Telefonate, SMS und Dateien. Anbieter werden über Umgebungsvariablen des Servers konfiguriert.',
  intro: 'Jede Person verbindet unter {link} ihre eigenen Postfächer und Kalender, hinterlegt ihre Telefonnummer und erhält einen Kalenderlink.',
  settingsLink: 'Meine Einstellungen',
  setWith: 'Festgelegt über',
  configured: 'Konfiguriert',
  notConfigured: 'Nicht konfiguriert',

  server: {
    title: 'Server',
    secretKeySet: 'Geheimer Schlüssel festgelegt',
    noSecretKey: 'Kein geheimer Schlüssel',
    publicAddress: 'Öffentliche Adresse',
    publicAddressHelp:
      'Die Anmeldung mit Google und Microsoft, Kalenderlinks und Telefonie-Webhooks verwenden diese Adresse. Sie muss daher die Adresse sein, unter der Personen und Anbieter titoForce erreichen.',
    noSecretKeyWarning:
      'Passwörter und Tokens verbundener Konten werden mit einem Schlüssel verschlüsselt, der in der Datenbank gespeichert ist. Legen Sie einen geheimen Schlüssel fest, damit eine Kopie der Datenbank allein sie nicht preisgibt. In der Produktion können Konten erst verbunden werden, wenn er festgelegt ist.',
  },

  relay: {
    title: 'E-Mail-Relay',
    on: 'Personen ohne verbundenes Postfach senden von {from}; Antworten gehen an ihre eigene Adresse.',
    off: 'Ohne Relay können nur Personen, die ein Postfach verbinden, E-Mails aus titoForce senden. E-Mails protokollieren können weiterhin alle.',
  },

  sync: {
    title: 'Synchronisierung und Dateien',
    interval: {
      one: 'Verbundene Konten werden jede Minute synchronisiert. Dateien dürfen jeweils bis zu {size} groß sein.',
      other: 'Verbundene Konten werden alle {count} Minuten synchronisiert. Dateien dürfen jeweils bis zu {size} groß sein.',
    },
    manual: 'Die automatische Synchronisierung ist deaktiviert; Konten werden manuell synchronisiert. Dateien dürfen jeweils bis zu {size} groß sein.',
  },

  google: {
    help: 'Gmail und Google Kalender. Aktivieren Sie in Google Cloud die Gmail API und die Google Calendar API und erstellen Sie einen OAuth-Client vom Typ „Webanwendung“ mit diesem Weiterleitungs-URI:',
    redirect: 'Google-Weiterleitungs-URI',
    verification:
      'titoForce fordert Lesezugriff auf Gmail an, was Google als eingeschränkten Bereich einstuft: Sofern die OAuth-App nicht intern in Ihrem Google Workspace ist, muss Google sie überprüfen, bevor andere Personen eine Verbindung herstellen können.',
  },

  microsoft: {
    help: 'Outlook-E-Mail und -Kalender über Microsoft Graph. Registrieren Sie in Microsoft Entra ID eine App mit einem geheimen Clientschlüssel und diesem Web-Umleitungs-URI:',
    redirect: 'Microsoft-Umleitungs-URI',
    permissions:
      'Delegierte Berechtigungen: User.Read, Mail.Read, Mail.Send, Calendars.ReadWrite und offline_access. Sofern TITO_MICROSOFT_TENANT nicht auf Ihre Mandanten-ID gesetzt ist, muss die App Konten in einem beliebigen Organisationsverzeichnis akzeptieren.',
  },

  telephony: {
    title: 'Telefonate und SMS',
    on: 'Anrufe und SMS laufen über {provider}. Click-to-Call ruft zuerst das eigene Telefon der Person an; sobald sie die 1 drückt, wird sie mit dem Kunden verbunden. Anrufe an eine konfigurierte Nummer klingeln beim Inhaber des Datensatzes der anrufenden Person; Anrufe von Unbekannten und für Inhaber ohne Telefonnummer gehen an den ersten Administrator.',
    off: 'Konfigurieren Sie Twilio oder Telnyx für Click-to-Call, SMS und die Protokollierung eingehender Anrufe. Ohne diese Anbieter protokollieren alle ihre Anrufe und SMS manuell.',
    smsOn:
      'SMS sind aktiviert: Sie werden als SMS-Aktivitäten protokolliert. Antworten werden in dem Datensatz protokolliert, aus dem zuletzt eine SMS an die Nummer des Absenders gesendet wurde (oder im Datensatz mit dieser Nummer), und der Person zugeordnet, die diese SMS gesendet hat. Nummern, die mit STOP antworten, erhalten erst wieder SMS, wenn sie mit START antworten.',
    smsOff: 'SMS sind deaktiviert (TITO_SMS=false).',
    a2p: 'In den USA blockieren Netzbetreiber SMS von lokalen Nummern, die nicht für A2P 10DLC registriert sind: Registrieren Sie Ihre Marke und Ihre Kampagne bei Ihrem Anbieter, bevor Sie Kunden per SMS kontaktieren.',
  },

  twilio: {
    number: 'Nummer: {number}',
    webhook: 'Webhook „A call comes in“ der Nummer (HTTP POST)',
    webhookLabel: 'Twilio-Sprach-Webhook',
    smsWebhook: 'Webhook „A message comes in“ der Nummer (HTTP POST)',
    smsWebhookLabel: 'Twilio-Nachrichten-Webhook',
    signature: 'titoForce legt die Status-Callbacks für jeden Anruf und jede SMS selbst fest. Anfragen werden anhand der Twilio-Signatur geprüft, die die öffentliche Adresse einschließt.',
  },

  telnyx: {
    help: 'Weisen Sie die Nummer einer „TeXML application“ mit diesen URLs (HTTP POST) zu und für SMS einem „messaging profile“ mit dem unten stehenden Webhook für eingehende Nachrichten (API v2).',
    voiceWebhook: 'Sprach-URL der „TeXML application“',
    statusWebhook: 'Status-Callback-URL der „TeXML application“',
    smsWebhook: 'Webhook-URL für eingehende Nachrichten des „messaging profile“',
    signature:
      'Anfragen werden anhand der Ed25519-Signatur von Telnyx mit dem „Public key“ Ihres Kontos geprüft (Account Settings › Keys & Credentials); Anfragen, die älter als fünf Minuten sind, werden abgelehnt.',
  },

  tracking: {
    title: 'Tracking von E-Mail-Öffnungen und -Klicks',
    help: 'Wenn diese Option aktiviert ist, können Personen die E-Mails nachverfolgen, die sie aus titoForce senden: Ein winziges Bild erfasst, wann eine E-Mail geöffnet wird, und Links werden über titoForce geleitet, um Klicks zu erfassen. Öffnungen und Klicks werden bei der E-Mail im Aktivitätsverlauf angezeigt.',
    accuracy:
      'Öffnungen sind Schätzwerte: Manche E-Mail-Apps laden Bilder vorab (z. B. „Datenschutz in Mail“ von Apple), andere blockieren sie. Eine E-Mail kann daher als geöffnet angezeigt werden, ohne gelesen worden zu sein, oder gelesen werden, ohne dass eine Öffnung erfasst wird.',
    privacy:
      'Beim Tracking werden personenbezogene Daten der Empfänger verarbeitet: Stellen Sie sicher, dass Sie dafür eine Rechtsgrundlage haben, und informieren Sie die Empfänger, wo das Gesetz es verlangt.',
    toggle: 'Tracking von Öffnungen und Klicks erlauben',
    turnedOn: 'E-Mail-Tracking aktiviert',
    turnedOff: 'E-Mail-Tracking deaktiviert',
  },

  files: {
    title: 'Dateispeicher',
    databaseBadge: 'Datenbank',
    database:
      'Neue Dateien werden in der Datenbank gespeichert. Um sie stattdessen in Amazon S3 oder einem S3-kompatiblen Dienst wie MinIO oder Cloudflare R2 abzulegen, setzen Sie TITO_FILE_STORAGE=s3 und legen Sie den Bucket fest.',
    s3: 'Neue Dateien werden im Bucket {bucket} auf {service} gespeichert. Downloads laufen über titoForce, daher muss der Bucket nicht öffentlich sein.',
    table: 'Gespeicherte Dateien',
    inDatabase: 'Dateien in der Datenbank',
    inS3: 'Dateien in S3',
    move: 'Eine Änderung des Speicherorts betrifft nur neue Dateien: Bereits gespeicherte Dateien bleiben, wo sie sind, und funktionieren weiterhin.',
    moveCommand: 'Um sie zu verschieben, führen Sie {command} auf dem Server aus.',
  },

  accounts: {
    title: 'Verbundene Konten',
    empty: 'Bisher hat niemand ein Postfach oder einen Kalender verbunden.',
    table: 'Verbundene Konten nach Anbieter',
    provider: 'Anbieter',
    accounts: 'Konten',
    failing: 'Mit Synchronisierungsfehlern',
  },
} satisfies Translation['setupIntegrations'];
