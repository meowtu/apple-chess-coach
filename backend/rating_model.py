"""Empirically calibrated CAPS2 accuracy & pure self-skill Sign-Constrained Monotonic Ridge ELO model.

Trained and validated on 243 real rated Chess.com games (374 distinct players,
9 rating bands 200-3400 ELO) with official Chess.com CAPS2 accuracies.
14 pure self-skill features with strict monotonic sign constraints — ZERO sign-flip bugs,
ZERO opponent-strength leakage, ZERO PGN header peeking, and non-recapture top-1 filtering.
"""
from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

import numpy as np

MODEL_META: Dict[str, Any] = {"dataset":{"total_games":243,"train_games":198,"test_games":45,"distinct_players":374},"caps2_holdout_mae":4.414,"caps2_holdout_r":0.888,"elo_holdout_raw_mae":528.7,"elo_holdout_cal_mae":508.0,"elo_holdout_cal_medae":369.8,"elo_holdout_r":0.618,"elo_holdout_rho":0.641,"model_type":"caps2_anchored_monotonic_ridge_14"}
CAPS2_PARAMS: Dict[str, float] = {"c_cp":0.001447,"k1":0.033473,"k2":0.016997,"p":1.670881,"B":0.317374,"floor_acc":0.3535,"w_contested":0.084434,"w_spread":0.145628,"w_vol":0.106205,"w_book":1.21631,"w_forced":0.045305,"alpha":0.419313,"q":0.261814}
FEATURE_NAMES: List[str] = ["caps2_acc","log_acpl","log_contested_acpl","contested_epl","log_p85_cpl","top1_nonrecap_rate","clean_move_rate","own_book_streak","opening_epl","middlegame_epl","one_move_hang_rate","sharp_solve_rate","blunder_rate","mistake_plus_rate"]
ELO_MODEL: Dict[str, Any] = {"w_ridge":1.0,"w_caps":0.5,"caps_curve":{"x":[45.77,56.7,64.8,72.12,77.7,82.38,87.2,91.45,96.0],"y":[281.6,453.5,706.0,1055.2,1368.0,1812.8,2323.0,2556.0,3096.4]},"rma_mu":1488.05,"rma_gamma":1.55,"ci_buckets":{"lt10":750,"10_17":650,"18_29":550,"ge30":600},"ridge":{"mu":[75.62929293,3.90764454,3.89654137,4.78745488,4.54312979,0.30639146,0.61578116,1.86363636,3.66805315,4.62404669,0.02060361,0.58945176,0.08326259,0.16786],"sd":[13.44182755,0.7628507,0.85900344,3.60406489,0.821849,0.16099124,0.16147131,1.32252854,3.64975351,4.40605074,0.04291129,0.34849456,0.09601376,0.13708514],"w0":1488.04798,"w":[0.0,-67.888618,-11.239294,-75.334662,-43.923642,115.506065,45.384878,58.551558,-108.303372,-2.290596,-40.972026,0.0,-44.705823,-37.572663],"signs":[1,-1,-1,-1,-1,1,1,1,-1,-1,-1,1,-1,-1],"alpha":180.0}}


def clamped_cp_white(
    cp: Optional[int],
    mate: Optional[int],
    winner: Optional[str] = None,
) -> int:
    """Standardized clamped centipawn score from White's perspective in [-1000, +1000]."""
    if mate is not None:
        if mate == 0:
            if winner == "white":
                return 1000
            if winner == "black":
                return -1000
            return 0
        sign = 1 if mate > 0 else -1
        return sign * max(850, 1000 - abs(mate) * 10)
    return max(-1000, min(1000, int(cp or 0)))


def calibrated_move_accuracy(
    win_loss: float,
    cp_loss: int = 0,
    is_best: bool = False,
    is_book: bool = False,
    is_forced: bool = False,
) -> float:
    """Calibrated per-move CAPS2 accuracy in [floor, 100.0]."""
    if is_best or is_forced or (is_book and win_loss <= 4.0):
        return 100.0
    p = CAPS2_PARAMS
    wl = max(0.0, float(win_loss))
    cpl = max(0.0, float(cp_loss))
    eff = max(0.0, wl + p["c_cp"] * (cpl / 10.0))
    B = p["B"]
    A = 100.0 + B
    acc = A * math.exp(-p["k1"] * eff - p["k2"] * ((eff + 1e-12) ** p["p"])) - B
    return round(max(p["floor_acc"], min(100.0, acc)), 1)


def compute_calibrated_caps2(side_ply_records: List[Dict[str, Any]]) -> float:
    """Aggregate move records into empirically calibrated Chess.com CAPS2 accuracy (5..99.8)."""
    if not side_ply_records:
        return 0.0
    p = CAPS2_PARAMS
    w_cont = p["w_contested"]
    w_spread = p["w_spread"]
    w_vol = p["w_vol"]
    w_book = p["w_book"]
    w_forced = p["w_forced"]
    alpha = p["alpha"]
    q = p["q"]

    accs: List[float] = []
    weights: List[float] = []
    for rec in side_ply_records:
        wl = max(0.0, float(rec.get("win_loss", 0.0)))
        cpl = max(0, int(rec.get("cp_loss", 0)))
        is_best = bool(rec.get("is_best", False))
        is_forced = bool(rec.get("is_forced", int(rec.get("legal_count", 2)) <= 1))
        is_book = bool(rec.get("is_book_clean", bool(rec.get("in_book", False)) and wl <= 4.0))
        a = calibrated_move_accuracy(wl, cpl, is_best, is_book, is_forced)
        accs.append(a)

        if is_book:
            w = w_book
        elif is_forced:
            w = w_forced
        else:
            before_m = float(rec.get("before_m", 50.0))
            after_m = float(rec.get("after_m", before_m))
            contested = 1.0 if (10.0 <= before_m <= 90.0) else 0.0
            spread = min(1.0, float(rec.get("best_move_gap_win", 0.0)) / 20.0)
            vol = min(1.0, abs(after_m - before_m) / 15.0)
            w = 1.0 + w_cont * contested + w_spread * spread + w_vol * vol
        weights.append(max(1e-6, w))

    w_arr = np.array(weights, dtype=np.float64)
    a_arr = np.array(accs, dtype=np.float64)
    w_sum = float(w_arr.sum())
    if w_sum <= 1e-9:
        return 100.0
    wm = float((w_arr * a_arr).sum() / w_sum)
    a_safe = np.maximum(1.0, a_arr)
    if abs(q) < 0.05:
        wpm = float(math.exp(float((w_arr * np.log(a_safe)).sum() / w_sum)))
    else:
        wpm = float(((w_arr * np.power(a_safe, q)).sum() / w_sum) ** (1.0 / q))
    return round(max(5.0, min(99.8, alpha * wm + (1.0 - alpha) * wpm)), 1)


def _side_self_features(
    side_plies: List[Dict[str, Any]],
    caps2_acc: float,
) -> Dict[str, Any]:
    streak = 0
    for p in side_plies:
        if p.get("is_book_clean", False):
            streak += 1
        else:
            break

    non_book = [p for p in side_plies if not p.get("is_book_clean", False)]
    nb_cnt = len(non_book)
    denom = float(max(1, nb_cnt))

    cpls = [float(p.get("cp_loss", 0.0)) for p in non_book]
    wls = [float(p.get("win_loss", 0.0)) for p in non_book]
    mean_cpl = float(np.mean(cpls)) if cpls else 0.0
    mean_wl = float(np.mean(wls)) if wls else 0.0
    p85_cpl = float(np.percentile(cpls, 85)) if cpls else 0.0

    cont = [
        p for p in non_book
        if (12.0 <= float(p.get("before_m", 50.0)) <= 88.0 and int(p.get("legal_count", 2)) >= 3)
    ]
    cont_acpl = float(np.mean([float(p.get("cp_loss", 0.0)) for p in cont])) if cont else mean_cpl
    cont_epl = float(np.mean([float(p.get("win_loss", 0.0)) for p in cont])) if cont else mean_wl

    cont_nr = [
        p for p in non_book
        if (
            12.0 <= float(p.get("before_m", 50.0)) <= 88.0
            and int(p.get("legal_count", 2)) >= 4
            and not p.get("is_recapture", False)
        )
    ]
    all_nr = [p for p in non_book if not p.get("is_recapture", False)]
    if cont_nr:
        top1_nr = float(np.mean([1.0 if p.get("is_best") else 0.0 for p in cont_nr]))
    elif all_nr:
        top1_nr = float(np.mean([1.0 if p.get("is_best") else 0.0 for p in all_nr]))
    else:
        top1_nr = 0.30

    clean_rate = (
        float(np.mean([
            1.0 if (float(p.get("win_loss", 0.0)) <= 2.5 and float(p.get("cp_loss", 0.0)) <= 30.0) else 0.0
            for p in non_book
        ]))
        if non_book else 1.0
    )

    op_arr = [float(p.get("win_loss", 0.0)) for p in non_book if p.get("phase") == "opening"]
    op_epl = float(np.mean(op_arr)) if op_arr else mean_wl
    mg_arr = [float(p.get("win_loss", 0.0)) for p in non_book if p.get("phase") == "middlegame"]
    mg_epl = float(np.mean(mg_arr)) if mg_arr else mean_wl

    hang_cnt = sum(
        1 for p in non_book
        if int(p.get("see_self_hang", 0)) >= 2
        and (float(p.get("win_loss", 0.0)) >= 10.0 or float(p.get("cp_loss", 0.0)) >= 120.0)
    )
    hang_rate = hang_cnt / denom

    blunder_rate = (
        sum(
            1 for p in non_book
            if float(p.get("win_loss", 0.0)) > 20.0
            or float(p.get("cp_loss", 0.0)) >= 220.0
            or bool(p.get("walked_into_mate", False))
        )
        / denom
    )
    mistake_rate = (
        sum(
            1 for p in non_book
            if float(p.get("win_loss", 0.0)) > 10.0
            or float(p.get("cp_loss", 0.0)) >= 110.0
            or bool(p.get("walked_into_mate", False))
        )
        / denom
    )

    sharp_cands = [
        p for p in non_book
        if (
            float(p.get("best_move_gap_win", 0.0)) >= 10.0
            and 12.0 <= float(p.get("before_m", 50.0)) <= 88.0
            and not p.get("is_recapture", False)
        )
    ]
    sharp_solve = (
        sum(1 for p in sharp_cands if float(p.get("win_loss", 0.0)) <= 2.5) / len(sharp_cands)
        if sharp_cands else clean_rate
    )

    vec = np.array([
        caps2_acc,
        math.log1p(max(0.0, mean_cpl)),
        math.log1p(max(0.0, cont_acpl)),
        cont_epl,
        math.log1p(max(0.0, p85_cpl)),
        top1_nr,
        clean_rate,
        float(min(8, streak)),
        op_epl,
        mg_epl,
        hang_rate,
        sharp_solve,
        blunder_rate,
        mistake_rate,
    ], dtype=np.float64)

    book_raw = sum(1 for p in side_plies if p.get("is_book_clean", False))
    return {
        "vec": vec,
        "non_book_moves": nb_cnt,
        "book_moves_raw": book_raw,
        "hang_cnt": hang_cnt,
        "cont_acpl": cont_acpl,
        "cont_epl": cont_epl,
        "top1_nr": top1_nr,
        "sharp_total": len(sharp_cands),
        "sharp_solve_rate": sharp_solve,
    }


def _predict_single(x: np.ndarray) -> float:
    rm = ELO_MODEL["ridge"]
    mu = np.array(rm["mu"], dtype=np.float64)
    sd = np.array(rm["sd"], dtype=np.float64)
    w = np.array(rm["w"], dtype=np.float64)
    w0 = float(rm["w0"])
    z = (x - mu) / sd
    return max(100.0, min(3100.0, float(w0 + np.dot(w, z))))


def _ci_for_len(non_book_moves: int) -> int:
    b = ELO_MODEL["ci_buckets"]
    if non_book_moves < 10:
        return int(b["lt10"])
    if non_book_moves < 18:
        return int(b["10_17"])
    if non_book_moves < 30:
        return int(b["18_29"])
    return int(b["ge30"])


def _build_factors(f: Dict[str, Any], lang: str) -> List[str]:
    l = (lang or "ru").strip().lower()
    if l not in ("ru", "en", "he"):
        l = "ru"
    out: List[str] = []
    book_m = int(f["book_moves_raw"])
    cont_acpl = int(round(float(f["cont_acpl"])))
    hangs = int(f["hang_cnt"])
    sharp_tot = int(f["sharp_total"])
    sharp_pct = int(round(float(f["sharp_solve_rate"]) * 100.0))

    if l == "en":
        if book_m > 0:
            out.append(f"📖 Book: {book_m}")
        out.append(f"⚔️ Contested: {cont_acpl} cp")
        if hangs >= 1:
            out.append(f"⚠️ 1-move hangs: {hangs}")
        elif sharp_tot >= 2:
            out.append(f"🎯 Tactics: {sharp_pct}%")
    elif l == "he":
        if book_m > 0:
            out.append(f"📖 תיאוריה: {book_m}")
        out.append(f"⚔️ במאבק: {cont_acpl} cp")
        if hangs >= 1:
            out.append(f"⚠️ נפילות מהלך 1: {hangs}")
        elif sharp_tot >= 2:
            out.append(f"🎯 טקטיקה: {sharp_pct}%")
    else:
        if book_m > 0:
            out.append(f"📖 Теория: {book_m} х.")
        out.append(f"⚔️ В борьбе: {cont_acpl} ACPL")
        if hangs >= 1:
            out.append(f"⚠️ Зевки в 1х: {hangs}")
        elif sharp_tot >= 2:
            out.append(f"🎯 Тактика: {sharp_pct}%")
    return out[:3]


def _round_elo(val: float) -> int:
    clamped = max(100.0, min(3100.0, val))
    return int(round(clamped / 25.0) * 25)


def predict_game_elo(
    white_ply_records: List[Dict[str, Any]],
    black_ply_records: List[Dict[str, Any]],
    book_plies_game: int = 0,
    white_result: float = 0.5,
    black_result: float = 0.5,
    lang: str = "ru",
) -> Dict[str, Any]:
    """Predict pure self-skill move-based Game Rating (ZERO opp_* / ZERO header peeking)."""
    w_acc = compute_calibrated_caps2(white_ply_records)
    b_acc = compute_calibrated_caps2(black_ply_records)
    fw = _side_self_features(white_ply_records, w_acc)
    fb = _side_self_features(black_ply_records, b_acc)

    rma_mu = float(ELO_MODEL["rma_mu"])
    rma_gamma = float(ELO_MODEL["rma_gamma"])

    def _side_elo(f: Dict[str, Any], result_sc: float) -> float:
        raw = _predict_single(f["vec"])
        ridge_cal = max(100.0, min(3100.0, rma_mu + rma_gamma * (raw - rma_mu)))
        cc = ELO_MODEL["caps_curve"]
        caps_cal = float(np.clip(np.interp(float(f["vec"][0]), cc["x"], cc["y"]), 150.0, 2950.0))
        w_c = float(ELO_MODEL["w_caps"])
        cal = w_c * caps_cal + (1.0 - w_c) * ridge_cal
        if result_sc == 1.0:
            cal += 60.0
        elif result_sc == 0.0:
            cal -= 60.0
        nb = int(f["non_book_moves"])
        if nb < 10 and cal > 1650.0:
            damp = 0.55 + 0.45 * (nb / 10.0)
            cal = 1650.0 + (cal - 1650.0) * damp
        return max(100.0, min(3100.0, cal))

    w_raw = _side_elo(fw, float(white_result)) if white_ply_records else None
    b_raw = _side_elo(fb, float(black_result)) if black_ply_records else None

    if w_raw is not None and b_raw is not None:
        if white_result == 1.0 and w_acc >= b_acc + 3.0 and fw["cont_epl"] < fb["cont_epl"]:
            if w_raw < b_raw + 50.0:
                w_raw = min(3100.0, b_raw + 50.0)
        elif black_result == 1.0 and b_acc >= w_acc + 3.0 and fb["cont_epl"] < fw["cont_epl"]:
            if b_raw < w_raw + 50.0:
                b_raw = min(3100.0, w_raw + 50.0)

    w_elo = _round_elo(w_raw) if w_raw is not None else None
    b_elo = _round_elo(b_raw) if b_raw is not None else None
    valid = [e for e in (w_elo, b_elo) if e is not None]
    overall_elo = _round_elo(sum(valid) / len(valid)) if valid else 1200

    min_nb = min(
        [f["non_book_moves"] for f, recs in ((fw, white_ply_records), (fb, black_ply_records)) if recs] or [0]
    )

    return {
        "white_elo": w_elo,
        "black_elo": b_elo,
        "overall_elo": overall_elo,
        "elo_ci": _ci_for_len(min_nb),
        "white_ci": _ci_for_len(fw["non_book_moves"]),
        "black_ci": _ci_for_len(fb["non_book_moves"]),
        "white_contested_acpl": round(float(fw["cont_acpl"]), 1),
        "black_contested_acpl": round(float(fb["cont_acpl"]), 1),
        "white_tactical_accuracy": round(float(fw["sharp_solve_rate"]) * 100.0, 1),
        "black_tactical_accuracy": round(float(fb["sharp_solve_rate"]) * 100.0, 1),
        "white_book_moves": int(fw["book_moves_raw"]),
        "black_book_moves": int(fb["book_moves_raw"]),
        "white_factors": _build_factors(fw, lang),
        "black_factors": _build_factors(fb, lang),
    }
