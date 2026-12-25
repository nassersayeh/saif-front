import { useRef, useState } from "react";
import { Wallet, ArrowLeft } from "lucide-react";
import { api, amount, cents } from "./shared";
export default function Opening({
	currency,
	done,
}: {
	currency: string;
	done: () => Promise<void>;
}) {
	const [raw, set] = useState(""),
		[error, fail] = useState(""),
		[busy, wait] = useState(false);
	const token = useRef(crypto.randomUUID());
	return (
		<main className="opening">
			<form
				className="card"
				onSubmit={async (e) => {
					e.preventDefault();
					if (busy) return;
					try {
						const text = raw
							.trim()
							.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
							.replace("٫", ".");
						if (!text) throw Error("أدخل المبلغ أو اكتب صفرًا");
						const value = cents(text);
						if (!Number.isSafeInteger(value) || value > 1e12)
							throw Error("المبلغ خارج النطاق");
						if (
							!confirm(
								"تأكيد رصيد الصندوق الافتتاحي " +
									amount(value) +
									" " +
									currency +
									"؟ يُسجّل هذا المبلغ مرة واحدة.",
							)
						)
							return;
						wait(true);
						await api(
							"records",
							{ kind: "capital", amount: value },
							token.current,
						);
						await done();
					} catch (e) {
						fail(e instanceof Error ? e.message : "تعذّر الحفظ");
					} finally {
						wait(false);
					}
				}}
			>
				<div className="mark">
					<Wallet size={32} />
				</div>
				<p>السيف للمحاسبة · إعداد الصندوق</p>
				<h2>كم معك رأس مال نقدي؟</h2>
				<p>
					أدخل النقد الموجود في الصندوق الآن، من دون قيمة البضاعة أو رصيد البنك.
					سيظهر كرصيد افتتاحي ولن يُحتسب ضمن المبيعات أو الربح.
				</p>
				<label htmlFor="capital">رأس المال الافتتاحي ({currency})</label>
				<input
					dir="ltr"
					inputMode="decimal"
					id="capital"
					placeholder="0.00"
					required
					value={raw}
					onChange={(e) => {
						set(e.target.value);
						fail("");
					}}
				/>
				<small>
					إذا بدأت بلا نقد، أدخل 0. سجّل البضاعة الموجودة مسبقًا ككميات افتتاحية،
					والمشتريات الجديدة بفواتير شراء.
				</small>
				{error && <strong role="alert">{error}</strong>}
				<button type="submit" className="primary" disabled={busy}>
					حفظ وبدء العمل <ArrowLeft />
				</button>
			</form>
		</main>
	);
}
