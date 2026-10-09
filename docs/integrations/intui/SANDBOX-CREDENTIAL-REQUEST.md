# Intui documentation + test / sandbox request (draft — the owner sends it)

**Non-binding technical inquiry — AUTHORIZED by the owner (P14-J J.15, 2026-10-02).** It does not accept new
commercial terms, sign an agreement, enable a production integration, send production credentials or perform any
live booking mutation.

> Subject: API IN test-mode access — Travel Hub Egypt (carrier account ____)
>
> We are preparing an integration of our carrier account with your API IN methods. Please enable **Test Mode /
> sandbox** access for our account and send the test credentials through your secure channel. We will use them only
> for test bookings created per your guide ("How to create a test booking to check the API IN methods").
>
> Please also send, as files or through your documentation portal, the **API documentation** for carriers
> (fleet.intui.travel/en/apifleet/) — we need it as a document we can keep with our integration records.
>
> Please also confirm: the authentication method and credential rotation; webhook or polling model for new orders,
> amendments and cancellations; rate limits; the order-retrieval method for our historical orders (read-only); the
> fields required to confirm/decline, to send meeting instructions and driver/car details; pagination and date
> filters for order retrieval; whether you issue **separate credentials** for read-only access, live carrier
> operations and agency/reseller use, and whether one credential may be used for more than one of them; and your
> technical contact.

Handling: credentials are stored only in the secrets manager under a **test** connection
(`SANDBOX` credential binding for the `INTUI_LIVE_SUPPLIER` profile, `../CREDENTIAL-MODEL.md`); never in Git, e-mail threads or chats.
Production credentials are requested only after G5/G6 and the owner's approval (G7).
