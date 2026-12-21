"""Output schema of the OCR service (docs/06-OCR-SPEC.md section 1). Strict on purpose.

Every field is `{value, confidence, evidence}`. A field that was not found has value null and confidence 0.
Money is an integer number of Rupiah, never a float or a string.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

DocType = Literal["ewallet_payment", "ewallet_topup", "bank_transfer", "receipt", "other"]
Direction = Literal["out", "in"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class _Read(_Strict):
    """Common part of a read value: how sure the reader is and the text it came from."""

    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    evidence: str | None = None


class TextField(_Read):
    value: str | None = None

    @model_validator(mode="after")
    def _missing_means_zero(self) -> "TextField":
        if self.value is None:
            self.confidence = 0.0
        return self


class MoneyField(_Read):
    value: StrictInt | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def _missing_means_zero(self) -> "MoneyField":
        if self.value is None:
            self.confidence = 0.0
        return self


class QuantityField(_Read):
    value: float | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def _missing_means_zero(self) -> "QuantityField":
        if self.value is None:
            self.confidence = 0.0
        return self


class DateTimeField(_Read):
    """ISO 8601 with an offset. Date-only text is not accepted here: the parser adds the default +07:00."""

    value: str | None = None

    @field_validator("value")
    @classmethod
    def _iso_with_offset(cls, v: str | None) -> str | None:
        if v is None:
            return v
        parsed = datetime.fromisoformat(v)
        if parsed.tzinfo is None:
            raise ValueError("occurred_at needs a timezone offset, for example +07:00")
        return v

    @model_validator(mode="after")
    def _missing_means_zero(self) -> "DateTimeField":
        if self.value is None:
            self.confidence = 0.0
        return self


class DirectionField(_Read):
    value: Direction | None = None

    @model_validator(mode="after")
    def _missing_means_zero(self) -> "DirectionField":
        if self.value is None:
            self.confidence = 0.0
        return self


class Item(_Strict):
    name: TextField = Field(default_factory=TextField)
    quantity: QuantityField = Field(default_factory=QuantityField)
    unit_price: MoneyField = Field(default_factory=MoneyField)
    line_amount: MoneyField = Field(default_factory=MoneyField)


class ScanResult(_Strict):
    schema_version: Literal["1.0"] = "1.0"
    doc_type: DocType = "other"
    currency: Literal["IDR"] = "IDR"
    merchant_name: TextField = Field(default_factory=TextField)
    occurred_at: DateTimeField = Field(default_factory=DateTimeField)
    total_amount: MoneyField = Field(default_factory=MoneyField)
    subtotal_amount: MoneyField = Field(default_factory=MoneyField)
    tax_amount: MoneyField = Field(default_factory=MoneyField)
    service_amount: MoneyField = Field(default_factory=MoneyField)
    discount_amount: MoneyField = Field(default_factory=MoneyField)  # positive number
    payment_method: TextField = Field(default_factory=TextField)
    reference_no: TextField = Field(default_factory=TextField)
    counterparty_name: TextField = Field(default_factory=TextField)
    direction: DirectionField = Field(default_factory=DirectionField)
    items: list[Item] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
