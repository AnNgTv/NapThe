package com.yourname.napthe.api.implementations;

import com.yourname.napthe.api.CardProvider;
import com.yourname.napthe.api.Callback;
import com.yourname.napthe.models.CardEntry;

/** Safe default: direct in-game card submission is disabled. */
public final class DisabledCardProvider implements CardProvider {
    @Override
    public void sendCard(CardEntry card, Callback callback) {
        callback.onFailure("Nạp thẻ trong game đã tắt. Hãy sử dụng website thanh toán của máy chủ.");
    }
}
