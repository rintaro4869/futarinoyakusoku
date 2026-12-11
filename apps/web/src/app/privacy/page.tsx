'use client'

import { useEffect, useState } from 'react'

type Lang = 'ja' | 'en' | 'ko' | 'zh-Hant' | 'zh-Hans'

const LANG_LABELS: Record<Lang, string> = {
  ja: '日本語',
  en: 'English',
  ko: '한국어',
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
}

const CONTENT: Record<Lang, {
  pageTitle: string
  title: string
  intro: string
  sections: { title: string; body: string[] }[]
}> = {
  ja: {
    pageTitle: 'プライバシーポリシー | Pairlog',
    title: 'プライバシーポリシー',
    intro: 'Pairlog は、ふたりの約束を安心して記録できることを大切にしています。このページでは、アプリ内で扱う情報と、その使い方をわかりやすくまとめています。',
    sections: [
      {
        title: '1. 取得する情報',
        body: [
          'Pairlog では、アカウント利用に必要なメールアドレス、パスワード、約束の内容、記録、ポイント情報を扱います。',
          '通知を有効にした場合は、リマインドのための通知設定も利用します。',
        ],
      },
      {
        title: '2. 利用目的',
        body: [
          'ふたりの約束を記録し、達成状況やごほうびの進み具合を表示するために使います。',
          'パスワード再設定、障害対応、安全機能の提供にも利用します。',
        ],
      },
      {
        title: '3. 保管と共有',
        body: [
          'データは Pairlog の提供に必要な範囲で保存され、第三者へ販売しません。',
          'メール送信やインフラ運用に必要な外部サービスを利用する場合があります。',
        ],
      },
      {
        title: '4. データ削除',
        body: [
          'サービス終了に伴い、本番データベースに保存されていたアカウント情報と記録を削除しました。ログインやアプリからのアカウント操作は利用できません。',
          '端末内に保存されたデータは端末に残る場合があります。',
        ],
      },
      {
        title: '5. 公開ページのアクセス解析',
        body: [
          'サービス提供中は、同意を得た場合に公開案内ページの利用状況をGoogle Analyticsで計測していました。終了案内サイトではこの計測を停止しました。',
        ],
      },
      {
        title: '6. アプリの利用状況と障害の計測',
        body: [
          'Firebaseを組み込んだアプリ版では、画面の利用、登録・ペア作成・記録の完了回数、クラッシュ情報、端末・OS情報などをGoogleのAnalyticsとCrashlyticsに送信します。',
          'メールアドレス、ふたりの名前、約束や日記の内容、招待コードは計測イベントに含めません。',
        ],
      },
      {
        title: '7. お問い合わせ',
        body: [
          'プライバシーに関するお問い合わせは、これまでにご案内した連絡先をご利用ください。',
        ],
      },
    ],
  },

  en: {
    pageTitle: 'Privacy Policy | Pairlog',
    title: 'Privacy Policy',
    intro: 'Pairlog is committed to keeping your shared memories safe. This page explains what information the app handles and how it is used.',
    sections: [
      {
        title: '1. Information We Collect',
        body: [
          'Pairlog handles your email address, password, promise records, logs, and point information needed to use the app.',
          'If you enable notifications, we also use notification settings to send reminders.',
        ],
      },
      {
        title: '2. How We Use Your Information',
        body: [
          'To record your promises and display progress and reward status.',
          'For password resets, incident response, and providing safety features.',
        ],
      },
      {
        title: '3. Storage & Sharing',
        body: [
          'Data is stored only as necessary to provide Pairlog and is never sold to third parties.',
          'We may use external services for email delivery and infrastructure operation.',
        ],
      },
      {
        title: '4. Data Deletion',
        body: [
          'After the service shut down, we deleted the account information and records stored in the production database. Signing in and managing your account in the app are no longer available.',
          'Data saved on your device may remain there.',
        ],
      },
      {
        title: '5. Public-page Analytics',
        body: [
          'While Pairlog was available, we used Google Analytics to measure visits to our public pages with your consent. This tracking has been removed from the shutdown site.',
        ],
      },
      {
        title: '6. App Usage and Crash Diagnostics',
        body: [
          'App versions with Firebase send screen usage, counts of completed registration, pairing and records, crash reports, and device and OS details to Google Analytics and Crashlytics.',
          'Analytics events do not include email addresses, names, promise or diary contents, or invitation codes.',
        ],
      },
      {
        title: '7. Contact',
        body: [
          'For privacy inquiries, please use any contact details previously provided to you.',
        ],
      },
    ],
  },

  ko: {
    pageTitle: '개인정보 처리방침 | Pairlog',
    title: '개인정보 처리방침',
    intro: 'Pairlog는 두 사람의 소중한 기록을 안전하게 보관하는 것을 중요하게 생각합니다. 이 페이지에서는 앱에서 다루는 정보와 그 사용 방법을 안내합니다.',
    sections: [
      {
        title: '1. 수집하는 정보',
        body: [
          'Pairlog는 계정 이용에 필요한 이메일 주소, 비밀번호, 약속 내용, 기록, 포인트 정보를 처리합니다.',
          '알림을 활성화한 경우, 리마인드를 위한 알림 설정도 이용합니다.',
        ],
      },
      {
        title: '2. 이용 목적',
        body: [
          '두 사람의 약속을 기록하고 달성 현황 및 보상 진행 상황을 표시하기 위해 사용합니다.',
          '비밀번호 재설정, 장애 대응, 안전 기능 제공에도 이용합니다.',
        ],
      },
      {
        title: '3. 보관 및 공유',
        body: [
          '데이터는 Pairlog 제공에 필요한 범위 내에서 보관되며, 제3자에게 판매하지 않습니다.',
          '이메일 발송 및 인프라 운영에 필요한 외부 서비스를 이용할 수 있습니다.',
        ],
      },
      {
        title: '4. 데이터 삭제',
        body: [
          '서비스 종료에 따라 운영 데이터베이스에 저장된 계정 정보와 기록을 삭제했습니다. 로그인하거나 앱에서 계정을 관리할 수 없습니다.',
          '기기에 저장된 데이터는 기기에 남아 있을 수 있습니다.',
        ],
      },
      {
        title: '5. 공개 페이지 분석',
        body: [
          '서비스 운영 중에는 동의한 경우에 한해 Google Analytics로 공개 페이지 이용 현황을 측정했습니다. 종료 안내 사이트에서는 해당 측정을 중단했습니다.',
        ],
      },
      {
        title: '6. 앱 사용 및 오류 진단',
        body: [
          'Firebase가 포함된 앱 버전에서는 화면 이용, 가입·연결·기록 완료 횟수, 충돌 보고서, 기기 및 OS 정보를 Google Analytics와 Crashlytics로 전송합니다.',
          '분석 이벤트에는 이메일 주소, 이름, 약속이나 일기 내용, 초대 코드가 포함되지 않습니다.',
        ],
      },
      {
        title: '7. 문의',
        body: [
          '개인정보 관련 문의는 이전에 안내받은 연락처를 이용해 주세요.',
        ],
      },
    ],
  },

  'zh-Hant': {
    pageTitle: '隱私權政策 | Pairlog',
    title: '隱私權政策',
    intro: 'Pairlog 致力於安全地保存兩人的記錄。本頁面說明應用程式處理的資訊及其使用方式。',
    sections: [
      {
        title: '1. 收集的資訊',
        body: [
          'Pairlog 處理帳戶使用所需的電子郵件地址、密碼、約定內容、記錄及點數資訊。',
          '若您啟用通知，也會使用通知設定來傳送提醒。',
        ],
      },
      {
        title: '2. 使用目的',
        body: [
          '用於記錄兩人的約定，並顯示達成狀況及獎勵進度。',
          '也用於密碼重設、事故處理及安全功能的提供。',
        ],
      },
      {
        title: '3. 儲存與分享',
        body: [
          '資料僅在提供 Pairlog 所需的範圍內儲存，不會出售給第三方。',
          '可能使用外部服務來進行電子郵件傳送及基礎設施運營。',
        ],
      },
      {
        title: '4. 資料刪除',
        body: [
          '服務結束後，我們已刪除正式資料庫中的帳戶資訊與記錄。登入與應用程式內的帳戶管理已停止。',
          '儲存在裝置上的資料可能仍會保留在裝置上。',
        ],
      },
      {
        title: '5. 公開頁面分析',
        body: [
          '服務提供期間，我們在取得同意後使用 Google Analytics 分析公開頁面的使用情況。服務結束公告網站已停止這項分析。',
        ],
      },
      {
        title: '6. 應用程式使用及當機診斷',
        body: [
          '包含 Firebase 的應用程式版本會向 Google Analytics 和 Crashlytics 傳送畫面使用情況、註冊、配對與記錄完成次數、當機報告及裝置與作業系統資訊。',
          '分析事件不包含電子郵件地址、姓名、約定或日記內容、邀請碼。',
        ],
      },
      {
        title: '7. 聯絡方式',
        body: [
          '如有隱私相關問題，請使用先前提供的聯絡資訊。',
        ],
      },
    ],
  },

  'zh-Hans': {
    pageTitle: '隐私政策 | Pairlog',
    title: '隐私政策',
    intro: 'Pairlog 致力于安全地保存两人的记录。本页面说明应用程序处理的信息及其使用方式。',
    sections: [
      {
        title: '1. 收集的信息',
        body: [
          'Pairlog 处理账户使用所需的电子邮件地址、密码、约定内容、记录及积分信息。',
          '若您启用通知，也会使用通知设置来发送提醒。',
        ],
      },
      {
        title: '2. 使用目的',
        body: [
          '用于记录两人的约定，并显示达成状况及奖励进度。',
          '也用于密码重置、故障处理及安全功能的提供。',
        ],
      },
      {
        title: '3. 存储与共享',
        body: [
          '数据仅在提供 Pairlog 所需的范围内存储，不会出售给第三方。',
          '可能使用外部服务来进行电子邮件发送及基础设施运营。',
        ],
      },
      {
        title: '4. 数据删除',
        body: [
          '服务结束后，我们已删除生产数据库中的账户信息和记录。登录与应用内的账户管理功能已停止。',
          '保存在设备上的数据可能仍会留在设备上。',
        ],
      },
      {
        title: '5. 公开页面分析',
        body: [
          '服务运营期间，我们在获得同意后使用 Google Analytics 分析公开页面的使用情况。服务结束公告网站已停止这项分析。',
        ],
      },
      {
        title: '6. 应用使用及崩溃诊断',
        body: [
          '包含 Firebase 的应用版本会向 Google Analytics 和 Crashlytics 发送页面使用情况、注册、配对与记录完成次数、崩溃报告以及设备和操作系统信息。',
          '分析事件不包含电子邮件地址、姓名、约定或日记内容、邀请码。',
        ],
      },
      {
        title: '7. 联系方式',
        body: [
          '如有隐私相关问题，请使用之前提供的联系方式。',
        ],
      },
    ],
  },
}

function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'ja'
  const lang = navigator.language.toLowerCase()
  if (lang.startsWith('ko')) return 'ko'
  if (lang.startsWith('zh')) {
    if (lang.includes('hant') || lang.includes('tw') || lang.includes('hk') || lang.includes('mo')) return 'zh-Hant'
    return 'zh-Hans'
  }
  if (lang.startsWith('en')) return 'en'
  return 'ja'
}

export default function PrivacyPage() {
  const [lang, setLang] = useState<Lang>('ja')

  useEffect(() => {
    setLang(detectLang())
  }, [])

  const c = CONTENT[lang]

  return (
    <main className="min-h-screen bg-[#fff7fb] px-5 py-10">
      <div className="mx-auto max-w-2xl rounded-[28px] border border-[#f3d7e5] bg-white px-6 py-8 shadow-sm">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-[#d45b8b]">Pairlog</p>
        <h1 className="mb-4 text-3xl font-black tracking-tight text-[#2f2330]">{c.title}</h1>

        {/* Language selector */}
        <div className="mb-6 flex flex-wrap gap-2">
          {(Object.keys(LANG_LABELS) as Lang[]).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                lang === l
                  ? 'bg-[#d45b8b] text-white'
                  : 'bg-[#fce7f3] text-[#d45b8b] hover:bg-[#f8d0e5]'
              }`}
            >
              {LANG_LABELS[l]}
            </button>
          ))}
        </div>
        <p className="mb-8 text-sm leading-7 text-[#6b5a68]">{c.intro}</p>

        <div className="space-y-5">
          {c.sections.map((section) => (
            <section key={section.title} className="rounded-2xl border border-[#f4e4ec] bg-[#fffafb] p-5">
              <h2 className="mb-3 text-base font-bold text-[#2f2330]">{section.title}</h2>
              <div className="space-y-3 text-sm leading-7 text-[#5f5260]">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}
