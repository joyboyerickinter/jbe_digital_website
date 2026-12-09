import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type ExpiredOrder = {
  id: string;
  created_at: string;
  payment_proof_path: string | null;
};

const BATCH_SIZE = 25;
const MAX_ORDERS_PER_RUN = 100;
const BUCKET = "payment-proofs";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  let serviceKey = legacyServiceKey;
  if (secretKeysRaw) {
    try {
      const keys = JSON.parse(secretKeysRaw) as Record<string, string>;
      serviceKey = keys.default || serviceKey;
    } catch {
      return Response.json({ error: "Supabase secret keys are not configured correctly" }, { status: 500 });
    }
  }

  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Supabase server credentials are unavailable" }, { status: 500 });
  }

  const cleanupToken = req.headers.get("x-cleanup-token");
  if (!cleanupToken) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const baseUrl = supabaseUrl.replace(/\/$/, "");
  const apiHeaders = {
    apikey: serviceKey,
    "Content-Type": "application/json",
  };

  try {
    const verifyResponse = await fetch(`${baseUrl}/rest/v1/rpc/verify_order_cleanup_token`, {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({ p_token: cleanupToken }),
    });

    if (!verifyResponse.ok) {
      console.error("Cleanup token verification failed", await verifyResponse.text());
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tokenIsValid = await verifyResponse.json();
    if (tokenIsValid !== true) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    let dryRun = false;
    try {
      const body = await req.json();
      dryRun = body?.dry_run === true;
    } catch {
      // An empty body means a real scheduled cleanup.
    }

    const cutoffResponse = await fetch(`${baseUrl}/rest/v1/rpc/order_cleanup_cutoff`, {
      method: "POST",
      headers: apiHeaders,
      body: "{}",
    });
    if (!cutoffResponse.ok) {
      throw new Error(`Could not calculate retention cutoff: ${await cutoffResponse.text()}`);
    }
    const cutoffValue = await cutoffResponse.json();
    const cutoffAt = Array.isArray(cutoffValue) ? cutoffValue[0] : cutoffValue;
    if (typeof cutoffAt !== "string") {
      throw new Error("Database returned an invalid retention cutoff");
    }

    const startedAt = new Date().toISOString();
    let scannedOrders = 0;
    let deletedOrders = 0;
    let deletedPaymentProofs = 0;
    const errors: Array<{ order_id: string; message: string }> = [];

    if (dryRun) {
      const countResponse = await fetch(
        `${baseUrl}/rest/v1/orders?select=id&created_at=lt.${encodeURIComponent(cutoffAt)}`,
        { method: "HEAD", headers: { ...apiHeaders, Prefer: "count=exact" } },
      );
      if (!countResponse.ok) {
        throw new Error(`Dry-run count failed: ${await countResponse.text()}`);
      }
      const contentRange = countResponse.headers.get("content-range");
      const eligibleOrders = contentRange?.split("/")[1];
      const logResponse = await fetch(`${baseUrl}/rest/v1/order_cleanup_logs`, {
        method: "POST",
        headers: { ...apiHeaders, Prefer: "return=minimal" },
        body: JSON.stringify({
          started_at: startedAt,
          finished_at: new Date().toISOString(),
          cutoff_at: cutoffAt,
          scanned_orders: eligibleOrders && eligibleOrders !== "*" ? Number(eligibleOrders) : 0,
          deleted_orders: 0,
          deleted_payment_proofs: 0,
          failed_orders: 0,
          dry_run: true,
          error_details: [],
        }),
      });
      if (!logResponse.ok) {
        throw new Error(`Could not write dry-run log: ${await logResponse.text()}`);
      }
      return Response.json({
        ok: true,
        dry_run: true,
        cutoff_at: cutoffAt,
        eligible_orders: eligibleOrders && eligibleOrders !== "*" ? Number(eligibleOrders) : null,
        deleted_orders: 0,
      });
    }

    while (scannedOrders < MAX_ORDERS_PER_RUN) {
      const remaining = MAX_ORDERS_PER_RUN - scannedOrders;
      const limit = Math.min(BATCH_SIZE, remaining);
      const queryUrl = new URL(`${baseUrl}/rest/v1/orders`);
      queryUrl.searchParams.set("select", "id,created_at,payment_proof_path");
      queryUrl.searchParams.set("created_at", `lt.${cutoffAt}`);
      queryUrl.searchParams.set("order", "created_at.asc");
      queryUrl.searchParams.set("limit", String(limit));

      const ordersResponse = await fetch(queryUrl, { headers: apiHeaders });
      if (!ordersResponse.ok) {
        throw new Error(`Could not load expired orders: ${await ordersResponse.text()}`);
      }

      const orders = (await ordersResponse.json()) as ExpiredOrder[];
      if (orders.length === 0) break;

      let deletedInBatch = 0;
      for (const order of orders) {
        scannedOrders += 1;
        try {
          if (order.payment_proof_path) {
            const storageResponse = await fetch(`${baseUrl}/storage/v1/object/${BUCKET}`, {
              method: "DELETE",
              headers: apiHeaders,
              body: JSON.stringify({ prefixes: [order.payment_proof_path] }),
            });
            if (!storageResponse.ok) {
              throw new Error(`Payment screenshot deletion failed: ${await storageResponse.text()}`);
            }
            deletedPaymentProofs += 1;
          }

          const deleteUrl = new URL(`${baseUrl}/rest/v1/orders`);
          deleteUrl.searchParams.set("id", `eq.${order.id}`);
          deleteUrl.searchParams.set("created_at", `lt.${cutoffAt}`);
          const deleteResponse = await fetch(deleteUrl, {
            method: "DELETE",
            headers: { ...apiHeaders, Prefer: "return=representation" },
          });
          if (!deleteResponse.ok) {
            throw new Error(`Order deletion failed: ${await deleteResponse.text()}`);
          }
          const deletedRows = await deleteResponse.json();
          if (!Array.isArray(deletedRows) || deletedRows.length !== 1) {
            throw new Error("Order was not deleted; it may have changed during cleanup");
          }
          deletedOrders += 1;
          deletedInBatch += 1;
        } catch (error) {
          errors.push({
            order_id: order.id,
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }

      // If every row in this batch failed, stop and retry them on the next scheduled run.
      if (deletedInBatch === 0) break;
    }

    const logResponse = await fetch(`${baseUrl}/rest/v1/order_cleanup_logs`, {
      method: "POST",
      headers: { ...apiHeaders, Prefer: "return=minimal" },
      body: JSON.stringify({
        started_at: startedAt,
        finished_at: new Date().toISOString(),
        cutoff_at: cutoffAt,
        scanned_orders: scannedOrders,
        deleted_orders: deletedOrders,
        deleted_payment_proofs: deletedPaymentProofs,
        failed_orders: errors.length,
        dry_run: false,
        error_details: errors,
      }),
    });
    if (!logResponse.ok) {
      throw new Error(`Cleanup finished but log writing failed: ${await logResponse.text()}`);
    }

    return Response.json({
      ok: errors.length === 0,
      dry_run: false,
      cutoff_at: cutoffAt,
      scanned_orders: scannedOrders,
      deleted_orders: deletedOrders,
      deleted_payment_proofs: deletedPaymentProofs,
      failed_orders: errors.length,
      errors,
    });
  } catch (error) {
    console.error("Order auto-delete failed", error);
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
});
