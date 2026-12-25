import { useRef, useState } from "react";
import { Eraser, TriangleAlert } from "lucide-react";
import { api } from "./shared";

export function clearLocalBooks() {
	for (const key of Object.keys(sessionStorage))
		if (key.startsWith("draft-")) sessionStorage.removeItem(key);
	localStorage.removeItem("theme");
	location.replace("/");
}

export default function Format({ user }: { user: string }) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [phrase, setPhrase] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	return (
		<>
			<button
				type="button"
				className="deleteRecord formatTrigger"
				onClick={() => dialog.current?.showModal()}
			>
				<Eraser />
				فورمات
			</button>
			<dialog
				className="formatDialog"
				ref={dialog}
				aria-labelledby="formatTitle"
				onCancel={(e) => {
					if (busy) e.preventDefault();
				}}
				onClose={() => {
					dialog.current?.querySelector("form")?.reset();
					setPhrase("");
					setError("");
				}}
			>
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						if (busy || phrase !== "فورمات") return;
						const form = e.currentTarget;
						setBusy(true);
						setError("");
						try {
							await api("format", {
								confirmation: phrase,
								password: new FormData(form).get("password"),
							});
							if ("BroadcastChannel" in window) {
								const channel = new BroadcastChannel("saif-format");
								channel.postMessage("reset");
								channel.close();
							}
							clearLocalBooks();
						} catch (err) {
							form.querySelector<HTMLInputElement>("[name=password]")!.value =
								"";
							setError(
								err instanceof Error
									? err.message
									: "تعذّر تأكيد النتيجة. حدّث الصفحة قبل المحاولة مجددًا.",
							);
							setBusy(false);
						}
					}}
				>
					<h2 id="formatTitle">
						<TriangleAlert /> فورمات النظام
					</h2>
					<p>
						سيُحذف نهائيًا كل ما في الدفتر الحالي، بما فيه الأصناف والمخزون
						والفواتير والسندات والذمم والأرصدة والإعدادات وسجل العمليات. سيبقى
						فقط حساب المدير <b>{user}</b> وكلمة مروره.
					</p>
					<p>
						لا يمكن التراجع من داخل التطبيق. ستنتهي الجلسات وتبدأ برأس مال جديد
						بعد تسجيل الدخول.
					</p>
					<label>
						كلمة مرور المدير
						<input
							name="password"
							type="password"
							autoComplete="current-password"
							required
							disabled={busy}
						/>
					</label>
					<label>
						اكتب «فورمات» للتأكيد
						<input
							name="confirmation"
							autoComplete="off"
							required
							value={phrase}
							onChange={(e) => setPhrase(e.target.value)}
							disabled={busy}
						/>
					</label>
					{error && <strong role="alert">{error}</strong>}
					<footer>
						<button
							type="button"
							disabled={busy}
							onClick={() => dialog.current?.close()}
						>
							إلغاء
						</button>
						<button
							className="formatConfirm"
							type="submit"
							disabled={busy || phrase !== "فورمات"}
						>
							{busy ? "جارٍ التصفير…" : "حذف كل البيانات"}
						</button>
					</footer>
				</form>
			</dialog>
		</>
	);
}
