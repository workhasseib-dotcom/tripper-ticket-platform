# Intui test / sandbox credential request (draft — the owner sends it)

> Subject: API IN test-mode access — Travel Hub Egypt (carrier account ____)
>
> We are preparing an integration of our carrier account with your API IN methods. Please enable **Test Mode /
> sandbox** access for our account and send the test credentials through your secure channel. We will use them only
> for test bookings created per your guide ("How to create a test booking to check the API IN methods").
>
> Please also confirm: the authentication method and credential rotation; webhook or polling model for new orders,
> amendments and cancellations; rate limits; the order-retrieval method for our historical orders (read-only); the
> fields required to confirm/decline, to send meeting instructions and driver/car details; and your technical contact.

Handling: credentials are stored only in the secrets manager under a **test** connection
(`INTUI_LIVE_SUPPLIER` profile in test mode, its own secret reference); never in Git, e-mail threads or chats.
Production credentials are requested only after G5/G6 and the owner's approval (G7).
