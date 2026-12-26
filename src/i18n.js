import { createContext, useContext } from "react";

const en = {
  tagline: "Money in an envelope. Send it as a link; no wallet needed to receive it.",
  send: "Send", links: "My links", wallet: "Wallet", testnet: "Stellar testnet, play money only",
  one: "One person", many: "Lucky envelopes", amount: "Amount", total: "Total to share", count: "Number of envelopes",
  equal: "Same amount each", lucky: "Random amounts (lucky draw)", note: "Message (optional)", notePh: "Happy new year!",
  noteHint: "The message travels inside the link, not on the blockchain.",
  expiry: "If unclaimed, it can be taken back after", m2: "2 minutes (demo)", h1: "1 hour", h24: "24 hours", d7: "7 days",
  create_one: "Create link", create_many: "Create {n} envelopes", funding: "Getting free test XLM…", creating: "Writing to Stellar…",
  cost: "Leaves your wallet now", cost_money: "Money in the links", cost_starter: "Starter XLM for the recipient (returns if you take the link back)", cost_locked: "Ledger deposit (returns when claimed or taken back)", cost_fee: "Network fee",
  ready: "Ready to send", ready_hint: "Anyone holding a link can claim it, so share it only with the right person.", copy: "Copy link", copy_all: "Copy all links", copy_address: "Copy address", copy_key: "Copy key", copied: "Copied", print: "Print envelopes", csv: "Download CSV", csv_warn: "This file holds the claim links. Keep it private.",
  view_tx: "View transaction", onchain: "What happened on-chain", atomic: "One transaction, all or nothing:",
  empty_links: "No links yet. Create one under Send.", st_open: "Waiting until {time}", st_expired: "Not claimed, ready to take back", st_claimed: "Claimed", st_returned: "Taken back", st_missing: "Never reached the network", st_closed: "Closed", st_unknown: "Checking…",
  take_back: "Take money back", taking: "Returning…", other_wallet: "Made with another wallet ({w})", partial: "Money returned. The starter XLM could not be recovered because someone had already changed the one-time account.",
  you_got: "Someone sent you money", until: "Claim before {time}", expired: "This envelope has expired. Only the sender can take the money back now.", loading: "Opening the envelope…",
  gone: "This envelope was already claimed or returned.", receive: "Receive it here", receive_hint: "No wallet? One is created in this browser as part of the claim. No sign-up, no fees to pay.", receive_have: "Goes into your PayLink wallet in this browser.",
  elsewhere: "Send it to another Stellar address", address: "Stellar testnet address (starts with G)", use_freighter: "Use my Freighter address", claim_to: "Claim to this address", claiming: "Claiming…",
  done: "The money is yours.", done_new: "Your new wallet is open. Save its secret key now: it is the only way back in if this browser is cleared.", go_wallet: "Open my wallet",
  unverified: "Unverified token. Issuer: {i}", usdc_note: "USDC (Circle testnet)",
  your_wallet: "Your wallet", browser_wallet: "Browser wallet", freighter_wallet: "Freighter", connect: "Connect Freighter", disconnect: "Use browser wallet", not_open: "Not opened yet", add_free: "Get free test XLM", add_usdc: "Allow USDC", usdc_help: "Then get test USDC from faucet.circle.com (choose Stellar testnet).",
  backup: "Back up secret key", hide: "Hide", restore: "Restore a wallet", restore_ph: "Secret key (starts with S)", restore_btn: "Restore", restore_warn: "This replaces the current browser wallet. Back it up first.", secret_warn: "Testnet only. Never paste a real (mainnet) secret key here.",
  footer: "No server and no database. The one-time key sits after the # in the link, which browsers never send to a web server.", local: "This page runs on localhost, so links and QR codes only open on this computer. Deploy it to test on a phone.",
  bad_amount: "Enter a number with at most 7 decimals.", amount_low: "Each link needs at least {min} {code}.", bad_count: "Choose between 2 and {max} envelopes.", split_too_small: "The total is too small for that many envelopes.",
  wallet_not_funded: "Your wallet has no XLM yet. Get free test XLM under Wallet.", friendbot_failed: "The test faucet (Friendbot) did not answer. Try again in a minute.", underfunded: "Not enough balance for this.", low_reserve: "Not enough XLM to keep the minimum ledger deposit.",
  needs_trustline: "That address has not allowed this token yet. Use “Receive it here”, or add the trustline first.", already_taken: "This envelope was already claimed or returned.", cannot_claim: "The network refused: it is not time yet, or the time is over.", too_late: "The signature came too late. Try again.", bad_seq: "The wallet was busy with another transaction. Try again.",
  bad_address: "That is not a valid Stellar address.", too_small_for_new_wallet: "This amount is too small to open a new wallet. Use an existing address.", link_broken: "The one-time account of this link no longer exists. The sender can still take the money back after expiry.",
  no_freighter: "Freighter extension not found.", freighter_refused: "Freighter did not approve the request.", freighter_network: "Switch Freighter to Test Network, then try again.",
  unconfirmed: "No confirmation yet. Do not repeat the payment; check My links in a minute.", rejected: "Stellar rejected the transaction.", network: "Could not reach Stellar. Check your connection and try again.", bad_secret: "That is not a valid secret key.", too_many_links: "Too many envelopes for one transaction.",
};

const vi = {
  tagline: "Tiền bỏ phong bì. Gửi bằng một đường link, người nhận không cần có ví trước.",
  send: "Gửi", links: "Link của tôi", wallet: "Ví", testnet: "Stellar testnet, chỉ là tiền thử",
  one: "Gửi một người", many: "Lì xì may mắn", amount: "Số tiền", total: "Tổng tiền chia", count: "Số phong bì",
  equal: "Chia đều", lucky: "Ngẫu nhiên (hái lộc)", note: "Lời nhắn (không bắt buộc)", notePh: "Chúc mừng năm mới!",
  noteHint: "Lời nhắn nằm trong link, không ghi lên blockchain.",
  expiry: "Nếu chưa ai nhận, lấy lại được sau", m2: "2 phút (thử)", h1: "1 giờ", h24: "24 giờ", d7: "7 ngày",
  create_one: "Tạo link", create_many: "Tạo {n} phong bì", funding: "Đang xin XLM thử miễn phí…", creating: "Đang ghi lên Stellar…",
  cost: "Trừ khỏi ví lúc này", cost_money: "Tiền trong link", cost_starter: "XLM khởi tạo cho người nhận (hoàn lại nếu bạn thu hồi)", cost_locked: "Ký quỹ sổ cái (hoàn lại khi nhận hoặc thu hồi)", cost_fee: "Phí mạng",
  ready: "Sẵn sàng gửi", ready_hint: "Ai có link đều nhận được, nên chỉ gửi đúng người.", copy: "Chép link", copy_all: "Chép tất cả link", copy_address: "Chép địa chỉ", copy_key: "Chép khóa", copied: "Đã chép", print: "In phong bì", csv: "Tải CSV", csv_warn: "Tệp này chứa link nhận tiền. Hãy giữ kín.",
  view_tx: "Xem giao dịch", onchain: "Trên chuỗi đã làm gì", atomic: "Một giao dịch, được hết hoặc không gì cả:",
  empty_links: "Chưa có link nào. Tạo ở mục Gửi.", st_open: "Đang chờ đến {time}", st_expired: "Chưa ai nhận, thu hồi được", st_claimed: "Đã nhận", st_returned: "Đã thu hồi", st_missing: "Chưa hề lên mạng", st_closed: "Đã đóng", st_unknown: "Đang kiểm tra…",
  take_back: "Lấy lại tiền", taking: "Đang hoàn…", other_wallet: "Tạo bằng ví khác ({w})", partial: "Đã lấy lại tiền. XLM khởi tạo không thu hồi được vì có người đã thay đổi tài khoản tạm.",
  you_got: "Bạn được gửi tiền", until: "Nhận trước {time}", expired: "Phong bì đã hết hạn. Giờ chỉ người gửi lấy lại được.", loading: "Đang mở phong bì…",
  gone: "Phong bì này đã được nhận hoặc đã thu hồi.", receive: "Nhận ngay tại đây", receive_hint: "Chưa có ví? Ví được tạo trên trình duyệt này cùng lúc với việc nhận tiền. Không đăng ký, không trả phí.", receive_have: "Tiền vào ví PayLink trên trình duyệt này.",
  elsewhere: "Chuyển đến địa chỉ Stellar khác", address: "Địa chỉ Stellar testnet (bắt đầu bằng G)", use_freighter: "Dùng địa chỉ Freighter", claim_to: "Nhận về địa chỉ này", claiming: "Đang nhận…",
  done: "Tiền đã là của bạn.", done_new: "Ví mới đã mở. Hãy lưu khóa bí mật ngay: đó là cách duy nhất vào lại nếu trình duyệt bị xóa dữ liệu.", go_wallet: "Mở ví của tôi",
  unverified: "Token chưa xác minh. Nhà phát hành: {i}", usdc_note: "USDC (Circle testnet)",
  your_wallet: "Ví của bạn", browser_wallet: "Ví trên trình duyệt", freighter_wallet: "Freighter", connect: "Kết nối Freighter", disconnect: "Dùng ví trình duyệt", not_open: "Chưa mở", add_free: "Nhận XLM thử", add_usdc: "Cho phép USDC", usdc_help: "Sau đó xin USDC thử tại faucet.circle.com (chọn Stellar testnet).",
  backup: "Sao lưu khóa bí mật", hide: "Ẩn", restore: "Khôi phục ví", restore_ph: "Khóa bí mật (bắt đầu bằng S)", restore_btn: "Khôi phục", restore_warn: "Ví hiện tại trên trình duyệt sẽ bị thay. Hãy sao lưu trước.", secret_warn: "Chỉ dùng testnet. Đừng bao giờ dán khóa thật (mainnet) vào đây.",
  footer: "Không máy chủ, không cơ sở dữ liệu. Khóa dùng một lần nằm sau dấu # trong link, trình duyệt không gửi phần này lên máy chủ web.", local: "Trang đang chạy ở localhost nên link và QR chỉ mở được trên máy này. Đưa lên mạng để thử bằng điện thoại.",
  bad_amount: "Nhập số với tối đa 7 chữ số thập phân.", amount_low: "Mỗi link cần ít nhất {min} {code}.", bad_count: "Chọn từ 2 đến {max} phong bì.", split_too_small: "Tổng tiền quá nhỏ cho số phong bì này.",
  wallet_not_funded: "Ví chưa có XLM. Vào mục Ví để nhận XLM thử.", friendbot_failed: "Vòi XLM thử (Friendbot) không phản hồi. Thử lại sau một phút.", underfunded: "Số dư không đủ.", low_reserve: "Không đủ XLM để giữ mức ký quỹ tối thiểu.",
  needs_trustline: "Địa chỉ đó chưa cho phép token này. Dùng “Nhận ngay tại đây”, hoặc thêm trustline trước.", already_taken: "Phong bì này đã được nhận hoặc đã thu hồi.", cannot_claim: "Mạng từ chối: chưa đến giờ hoặc đã quá giờ.", too_late: "Ký quá muộn. Hãy thử lại.", bad_seq: "Ví đang bận giao dịch khác. Hãy thử lại.",
  bad_address: "Địa chỉ Stellar không hợp lệ.", too_small_for_new_wallet: "Số tiền quá nhỏ để mở ví mới. Hãy dùng địa chỉ có sẵn.", link_broken: "Tài khoản tạm của link không còn. Người gửi vẫn lấy lại được tiền sau hạn.",
  no_freighter: "Không tìm thấy tiện ích Freighter.", freighter_refused: "Freighter không chấp thuận yêu cầu.", freighter_network: "Chuyển Freighter sang Test Network rồi thử lại.",
  unconfirmed: "Chưa có xác nhận. Đừng gửi lại; xem mục Link của tôi sau một phút.", rejected: "Stellar từ chối giao dịch.", network: "Không kết nối được Stellar. Kiểm tra mạng rồi thử lại.", bad_secret: "Khóa bí mật không hợp lệ.", too_many_links: "Quá nhiều phong bì cho một giao dịch.",
};

export const dictionaries = { en, vi };
export const translate = (lang) => (key, vars = {}) => (dictionaries[lang]?.[key] ?? en[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k]);
export const I18n = createContext({ lang: "en", t: translate("en") });
export const useT = () => useContext(I18n);
