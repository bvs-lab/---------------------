from flask import Flask, render_template, request, send_file
import io

import pandas as pd

app = Flask(__name__)


def calculate_overpayment(
    principal: float,
    years: int,
    annual_rate: float,
    prepayment: dict | None = None,
) -> dict:
    """
    Расчёт переплаты по аннуитетному кредиту.

    :param principal: сумма кредита (фактический размер займа после первоначального взноса)
    :param years: срок в годах
    :param annual_rate: годовая процентная ставка в процентах
    :return: словарь с месячным платежом, общей выплатой и переплатой
    """
    months = years * 12
    monthly_rate = annual_rate / 100 / 12

    if principal <= 0 or years <= 0 or annual_rate < 0:
        raise ValueError("Некорректные входные данные.")

    # Базовый аннуитетный платёж
    if monthly_rate == 0:
        monthly_payment = principal / months
    else:
        k = monthly_rate * (1 + monthly_rate) ** months / ((1 + monthly_rate) ** months - 1)
        monthly_payment = principal * k

    schedule: list[dict] = []
    balance = principal
    total_interest_paid = 0.0
    total_paid = 0.0

    pre_amount = 0.0
    pre_month = 0
    pre_mode = "term"
    if prepayment:
        pre_amount = max(float(prepayment.get("amount", 0) or 0), 0.0)
        pre_month = int(prepayment.get("month", 0) or 0)
        pre_mode = prepayment.get("mode", "term")

    n = 0
    while balance > 1e-6 and n < months * 2:
        n += 1

        if monthly_rate == 0:
            interest_part = 0.0
            principal_part = min(balance, monthly_payment)
        else:
            interest_part = balance * monthly_rate
            principal_part = monthly_payment - interest_part
            if principal_part < 0:
                principal_part = 0.0

        extra_principal = 0.0
        if pre_amount > 0 and n == pre_month:
            extra_principal = min(pre_amount, balance - principal_part)
            if extra_principal < 0:
                extra_principal = 0.0

        payment_effective = principal_part + interest_part + extra_principal

        balance -= principal_part + extra_principal
        if balance < 0:
            payment_effective += balance
            principal_part += balance
            balance = 0.0

        total_paid += max(payment_effective, 0.0)
        total_interest_paid += interest_part

        schedule.append(
            {
                "month": n,
                "payment": max(payment_effective, 0.0),
                "interest": interest_part,
                "principal": principal_part + extra_principal,
                "balance": balance,
            }
        )

        # После досрочного платежа можно пересчитать платёж, если режим "уменьшать платёж"
        if pre_amount > 0 and n == pre_month and pre_mode == "payment" and balance > 0:
            remaining_months = months - n
            if remaining_months <= 0:
                continue
            if monthly_rate == 0:
                monthly_payment = balance / remaining_months
            else:
                k = monthly_rate * (1 + monthly_rate) ** remaining_months / (
                    (1 + monthly_rate) ** remaining_months - 1
                )
                monthly_payment = balance * k

        # Если режим "уменьшать срок", просто выходим, когда баланс погашен

    total_payment = total_paid
    overpayment = total_interest_paid

    # Допустим, безопасный платёж — не более 40% дохода
    income_ratio = 0.4
    required_income = (schedule[0]["payment"] if schedule else 0.0) / income_ratio

    return {
        "monthly_payment": schedule[0]["payment"] if schedule else 0.0,
        "total_payment": total_payment,
        "overpayment": overpayment,
        "months": len(schedule),
        "required_income": required_income,
        "schedule": schedule,
    }


@app.route("/", methods=["GET", "POST"])
def index():
    result = None
    error = None

    if request.method == "POST":
        try:
            raw_principal = request.form.get("principal", "0")
            raw_down_payment = request.form.get("down_payment", "0")
            raw_years = request.form.get("years", "0")
            raw_rate = request.form.get("rate", "0")
            installment_mode_raw = request.form.get("installment_mode", "0")

            prepayment_enabled = request.form.get("prepayment_enabled") == "on"
            raw_pre_amount = request.form.get("prepayment_amount", "0")
            raw_pre_month = request.form.get("prepayment_month", "0")
            prepayment_mode = request.form.get("prepayment_mode", "term")

            # Убираем пробелы между разрядами и приводим запятую к точке
            principal = float(
                raw_principal.replace(" ", "").replace("\u00a0", "").replace(",", ".")
            )
            down_payment = float(
                raw_down_payment.replace(" ", "").replace("\u00a0", "").replace(",", ".")
                or 0
            )
            years = int(raw_years.replace(" ", "").replace("\u00a0", ""))
            rate = float(raw_rate.replace(" ", "").replace("\u00a0", "").replace(",", "."))

            installment_mode = installment_mode_raw == "1"
            if installment_mode:
                rate = 0.0

            if down_payment < 0:
                raise ValueError("Первоначальный взнос не может быть отрицательным.")
            if down_payment >= principal:
                raise ValueError("Первоначальный взнос должен быть меньше суммы кредита.")

            loan_amount = principal - down_payment

            prepayment: dict | None = None
            if prepayment_enabled:
                pre_amount = float(
                    raw_pre_amount.replace(" ", "").replace("\u00a0", "").replace(",", ".")
                    or 0
                )
                pre_month = int(raw_pre_month.replace(" ", "").replace("\u00a0", "") or 0)
                if pre_amount < 0:
                    raise ValueError("Сумма досрочного платежа не может быть отрицательной.")
                if pre_month < 0:
                    raise ValueError("Месяц досрочного платежа должен быть неотрицательным.")
                if pre_amount > 0 and pre_month > 0:
                    prepayment = {
                        "amount": pre_amount,
                        "month": pre_month,
                        "mode": prepayment_mode or "term",
                    }

            calc = calculate_overpayment(loan_amount, years, rate, prepayment=prepayment)

            result = {
                "principal": principal,
                "down_payment": down_payment,
                "loan_amount": loan_amount,
                "years": years,
                "rate": rate,
                "installment_mode": installment_mode,
                "monthly_payment": calc["monthly_payment"],
                "total_payment": calc["total_payment"],
                "overpayment": calc["overpayment"],
                "months": calc["months"],
                "required_income": calc["required_income"],
                "schedule": calc["schedule"],
                "prepayment_enabled": prepayment_enabled,
                "prepayment_amount": prepayment.get("amount") if prepayment else None,
                "prepayment_month": prepayment.get("month") if prepayment else None,
                "prepayment_mode": prepayment.get("mode") if prepayment else "term",
                "interest_share": (calc["overpayment"] / calc["total_payment"] * 100)
                if calc["total_payment"] > 0
                else 0,
                "principal_share": (loan_amount / calc["total_payment"] * 100)
                if calc["total_payment"] > 0
                else 0,
            }
        except ValueError as e:
            error = str(e)
        except Exception:
            error = "Произошла ошибка при расчёте. Проверьте введённые данные."

    return render_template("index.html", result=result, error=error)


@app.route("/export", methods=["POST"])
def export():
    try:
        raw_principal = request.form.get("principal", "0")
        raw_down_payment = request.form.get("down_payment", "0")
        raw_years = request.form.get("years", "0")
        raw_rate = request.form.get("rate", "0")
        installment_mode_raw = request.form.get("installment_mode", "0")

        prepayment_enabled = request.form.get("prepayment_enabled") == "on"
        raw_pre_amount = request.form.get("prepayment_amount", "0")
        raw_pre_month = request.form.get("prepayment_month", "0")
        prepayment_mode = request.form.get("prepayment_mode", "term")

        principal = float(
            raw_principal.replace(" ", "").replace("\u00a0", "").replace(",", ".")
        )
        down_payment = float(
            raw_down_payment.replace(" ", "").replace("\u00a0", "").replace(",", ".") or 0
        )
        years = int(raw_years.replace(" ", "").replace("\u00a0", ""))
        rate = float(raw_rate.replace(" ", "").replace("\u00a0", "").replace(",", "."))

        installment_mode = installment_mode_raw == "1"
        if installment_mode:
            rate = 0.0

        if down_payment < 0:
            raise ValueError("Первоначальный взнос не может быть отрицательным.")
        if down_payment >= principal:
            raise ValueError("Первоначальный взнос должен быть меньше суммы кредита.")

        loan_amount = principal - down_payment

        prepayment: dict | None = None
        if prepayment_enabled:
            pre_amount = float(
                raw_pre_amount.replace(" ", "").replace("\u00a0", "").replace(",", ".") or 0
            )
            pre_month = int(raw_pre_month.replace(" ", "").replace("\u00a0", "") or 0)
            if pre_amount < 0:
                raise ValueError("Сумма досрочного платежа не может быть отрицательной.")
            if pre_month < 0:
                raise ValueError("Месяц досрочного платежа должен быть неотрицательным.")
            if pre_amount > 0 and pre_month > 0:
                prepayment = {
                    "amount": pre_amount,
                    "month": pre_month,
                    "mode": prepayment_mode or "term",
                }

        calc = calculate_overpayment(loan_amount, years, rate, prepayment=prepayment)

        rows = [
            {
                "Месяц": row["month"],
                "Платёж": round(row["payment"], 2),
                "Проценты": round(row["interest"], 2),
                "Основной долг": round(row["principal"], 2),
                "Остаток долга": round(row["balance"], 2),
            }
            for row in calc["schedule"]
        ]

        df = pd.DataFrame(rows)
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="График платежей")
        output.seek(0)

        return send_file(
            output,
            as_attachment=True,
            download_name="mortgage_schedule.xlsx",
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    except Exception:
        return "Ошибка при формировании файла Excel", 500


if __name__ == "__main__":
    # Для локального запуска
    app.run(debug=True)


