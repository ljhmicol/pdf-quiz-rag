"""normalize_math_symbols 단위 테스트.

실행 (backend 디렉터리에서):
    python -m unittest discover -s tests -t .
"""
import unittest

from app.llm import normalize_math_symbols


class NormalizeMathSymbolsTest(unittest.TestCase):
    def test_exponent_and_greek(self):
        self.assertEqual(normalize_math_symbols("알파^2 + 베타^2"), "α² + β²")

    def test_exponent_variants(self):
        self.assertEqual(normalize_math_symbols("ax^2 + bx^3"), "ax² + bx³")
        self.assertEqual(normalize_math_symbols("x^{2}"), "x²")
        self.assertEqual(normalize_math_symbols("x**2"), "x²")
        self.assertEqual(normalize_math_symbols("2^10 바이트"), "2¹⁰ 바이트")
        self.assertEqual(normalize_math_symbols("O(n^2) 시간"), "O(n²) 시간")
        self.assertEqual(normalize_math_symbols("x^n"), "xⁿ")

    def test_bare_exponent_no_caret(self):
        # PDF에서 ²/³이 일반 숫자로 추출되면 LLM도 캐럿 없이 그대로 베껴 쓴다.
        self.assertEqual(normalize_math_symbols("ax2"), "ax²")
        self.assertEqual(normalize_math_symbols("b2"), "b²")
        self.assertEqual(normalize_math_symbols("x2"), "x²")
        self.assertEqual(normalize_math_symbols("α2"), "α²")
        self.assertEqual(normalize_math_symbols("β2"), "β²")
        self.assertEqual(normalize_math_symbols("(b')2"), "(b')²")
        self.assertEqual(normalize_math_symbols("(α + β)2"), "(α + β)²")
        self.assertEqual(normalize_math_symbols("(x - p)2"), "(x - p)²")
        self.assertEqual(normalize_math_symbols("α3"), "α³")
        self.assertEqual(normalize_math_symbols("β3"), "β³")
        self.assertEqual(normalize_math_symbols("(α + β)3"), "(α + β)³")
        self.assertEqual(
            normalize_math_symbols("α2 + β2 = (α + β)2"),
            "α² + β² = (α + β)²",
        )
        self.assertEqual(
            normalize_math_symbols("α3 + β3 = (α + β)3"),
            "α³ + β³ = (α + β)³",
        )

    def test_bare_exponent_false_positives_are_preserved(self):
        self.assertEqual(normalize_math_symbols("Q2"), "Q2")
        self.assertEqual(normalize_math_symbols("p.2"), "p.2")
        self.assertEqual(normalize_math_symbols("2b'"), "2b'")
        self.assertEqual(normalize_math_symbols("2αβ"), "2αβ")
        self.assertEqual(normalize_math_symbols("B2B"), "B2B")
        self.assertEqual(normalize_math_symbols("2문장"), "2문장")

    def test_markdown_emphasis_is_preserved(self):
        # '**2단원**'처럼 앞에 피연산자가 없는 ** 는 지수가 아니므로 그대로 둔다.
        self.assertEqual(normalize_math_symbols("**2단원** 정리"), "**2단원** 정리")

    def test_root(self):
        self.assertEqual(normalize_math_symbols("p + q 루트 m"), "p + q √m")
        self.assertEqual(normalize_math_symbols("루트2"), "√2")

    def test_inequality(self):
        self.assertEqual(normalize_math_symbols("알파 <= x <= 베타"), "α ≤ x ≤ β")
        self.assertEqual(normalize_math_symbols("n >= 1, a != b"), "n ≥ 1, a ≠ b")

    def test_common_words_are_preserved(self):
        self.assertEqual(normalize_math_symbols("알파벳과 베타 테스트"), "알파벳과 베타 테스트")
        self.assertEqual(normalize_math_symbols("알파고와 베타버전, 베타 버전"), "알파고와 베타버전, 베타 버전")

    def test_recurses_into_containers_and_keeps_non_strings(self):
        payload = {
            "questions": [
                {"question": "알파^2 값은?", "page": 3, "options": ["루트 m", "x >= 1"], "verified": True},
            ],
            "diagram": None,
        }
        self.assertEqual(
            normalize_math_symbols(payload),
            {
                "questions": [
                    {"question": "α² 값은?", "page": 3, "options": ["√m", "x ≥ 1"], "verified": True},
                ],
                "diagram": None,
            },
        )


if __name__ == "__main__":
    unittest.main()
