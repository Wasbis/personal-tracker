import math

from app.engines.layout import merge_rows


def box(x, y, w=100, h=20):
    return (x, y, x + w, y + h)


def test_boxes_on_one_row_join_with_wide_gaps_kept():
    lines = merge_rows([("70.000", 0.9, box(600, 0)), ("2x Es kopi", 0.8, box(0, 2)), ("35.000", 0.95, box(300, 1))])
    assert len(lines) == 1
    assert lines[0].text == "2x Es kopi  35.000  70.000"
    assert lines[0].confidence == 0.8  # the weakest box sets the line


def test_rows_stay_separate_and_in_reading_order():
    lines = merge_rows([("bawah", 1, box(0, 100)), ("atas kiri", 1, box(0, 0)), ("atas kanan", 1, box(120, 0))])
    assert [l.text for l in lines] == ["atas kiri  atas kanan", "bawah"]


def test_blank_text_is_dropped_and_empty_input_is_fine():
    assert merge_rows([]) == []
    assert merge_rows([("  ", 1, box(0, 0))]) == []


def test_a_tilted_receipt_keeps_each_row_together_with_skew():
    tilt = math.radians(4)
    # Left text and right amount of the same row: the right side sits lower because of the tilt.
    def tilted(x, row):
        return box(x, row * 60 + x * math.tan(tilt))

    items = [("Nasi", 1, tilted(0, 0)), ("30.000", 1, tilted(700, 0)), ("Teh", 1, tilted(0, 1)), ("8.000", 1, tilted(700, 1))]
    flat = merge_rows(items)  # no correction: the amount on the right drifts toward the next row
    fixed = merge_rows(items, skew=tilt)
    assert [l.text for l in fixed] == ["Nasi  30.000", "Teh  8.000"]
    assert [l.text for l in flat] != [l.text for l in fixed]
