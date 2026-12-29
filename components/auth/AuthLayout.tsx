import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./AuthLayout.module.css";

export function AuthLayout({
  mode,
  title,
  description,
  children,
}: {
  mode: "login" | "register";
  children: ReactNode;
  title?: string;
  description?: string;
}) {
  const login = mode === "login";
  return (
    <main className={`${styles.page} ${styles[mode]}`}>
      <section className={styles.panel} aria-labelledby="auth-title">
        <div className={styles.art}>
          <Image
            src={`/images/${mode}-illustration.webp`}
            alt=""
            priority
            fill
            sizes="(min-width: 1200px) 560px, (min-width: 768px) 47vw, 110px"
            className="object-cover"
          />
        </div>
        <div className={styles.formPane}>
          <header className={styles.heading}>
            <h1
              id="auth-title"
              className="text-2xl font-bold tracking-tight sm:text-3xl"
            >
              {title ?? (login ? "會員登入" : "註冊會員")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {description ??
                (login
                  ? "歡迎回來，登入後繼續編輯你的報告。"
                  : "註冊後請到信箱點選驗證連結，完成後即可登入。")}
            </p>
          </header>
          <div className={styles.content}>{children}</div>
        </div>
      </section>
    </main>
  );
}
