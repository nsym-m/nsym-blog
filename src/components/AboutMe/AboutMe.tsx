import styles from './AboutMe.module.css'
import { config } from '../../config'
import Image from 'next/image'

const { github, twitter, zenn, qiita } = config.social
const links = {
  GitHub: 'https://github.com/' + github,
  X: 'https://x.com/' + twitter,
  Zenn: 'https://zenn.dev/' + zenn,
  Qiita: 'https://qiita.com/' + qiita,
}
export function AboutMe() {
  return (
    <section className={styles.profile}>
      <Image
        className={styles.avatar}
        src={'/images/' + config.image.avatar}
        alt="猫のアイコン"
        width={95}
        height={95}
        priority
      />
      <h1>
        nsym<span>.</span>dev
      </h1>
      <p>
        普段は Go でバックエンドを開発しています。
        <br />
        技術の話や読んだ本のことを書いています。
      </p>
      <div className={styles.links}>
        {Object.entries(links).map(([name, url]) => (
          <a key={name} href={url} target="_blank" rel="noopener noreferrer">
            {name}
            <svg
              aria-hidden="true"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 19 19 5M6 5h13v13" />
            </svg>
          </a>
        ))}
      </div>
    </section>
  )
}
