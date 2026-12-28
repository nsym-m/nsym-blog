import social from './social.json'

const profile = [
  '普段は GoやJavaでバックエンドを開発しています。',
  '技術の話や読んだ本のことを書いています。',
  '犬と猫と暮らしています。',
]

export const config = {
  siteTitle: "nsym.dev",
  profile,
  description: profile.join(''),
  siteUrl: 'https://nsym.dev',
  social,
  image: {
    avatar: '60309119.jpeg',
    header: 'header.jpg',
  },
  excerptLength: 160,
  articleFileName: 'index.md',
  // dark-colorblind.jsonはGitHubのカラーテーマ。下記手順でjson取得
  // see: https://github.com/primer/github-vscode-theme/tree/main
  // $ git clone git@github.com:primer/github-vscode-theme.git
  // $ cd github-vscode-theme
  // $ npm install
  // $ npm run start
  // 別プロセスのシェル起動
  // $ cp themes/dark-colorblind.json ../nsym-blog/src/assets
  // 他のテーマはリポジトリやVS Codeのアプリディレクトリ内にjsonがあるがGitHubのはなく、リポジトリ内でjson生成していたためこのように対応
  codeTheme: 'dark-colorblind.json',
} as const
