# Stellar Hacks: Full Orbit
**Track / loại bài nộp:** Open (không bắt buộc chủ đề, $10K XLM, top 10)

## Deadline
- Nộp bài: 29/12/2026, 20:00 UTC (= 30/12/2026, 03:00 giờ VN)
- Mở nộp bài từ 14/12/2026

## Link form nộp bài
- https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail  (bấm Submit BUIDL)
- Luật: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules

## Lưu ý
- Cần repo GitHub công khai + hướng dẫn chạy + deploy testnet/mainnet có contract ID hoặc tx hash. Chỉ tính phần làm từ 14/12.

## Link và X bổ sung
- Trang chính: https://dorahacks.io/hackathon/stellar-hacks-full-orbit
- Docs: https://developers.stellar.org/
- X: @BuildOnStellar (chưa kiểm), @DoraHacks (chưa kiểm)

## Ý tưởng đề xuất: PayLink Stellar
- **Core dùng chung:** C1 PayLink
- **Thứ tự ưu tiên (trên 20):** 1 (làm ngay)
- **Vấn đề giải quyết:** Gửi tiền cho người chưa có ví là bước khó nhất của remittance.
- **MVP:** Tạo link gửi USDC testnet, người nhận bấm link để nhận; tự thu hồi nếu 24 giờ không ai nhận; hiện tx hash trên explorer.
- **Tech stack:** React/Vite, @stellar/stellar-sdk, claimable balances có predicate thời gian, Friendbot. Passkey là phần thêm nếu kịp.
- **Lý do dễ thắng:** Demo trực tiếp thấy tx hash trong vài giây. Nhiều đội Stellar đang làm hướng agent/x402/guardrail nên hướng này ít đụng hàng hơn.
- **Cần xác minh / lưu ý:** Chỉ tính phần làm từ 14/12. Cần repo công khai, hướng dẫn chạy, contract ID hoặc tx hash.
