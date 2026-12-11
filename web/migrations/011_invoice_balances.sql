-- What is still owed on each invoice: its total less finalized receipts applied to it. Reports, the trust
-- statement, aging and the client pages all read this one definition, so a change to what counts as paid
-- (a new receipt status, say) is made once (CR-070).
CREATE VIEW invoice_balances AS
SELECT i.id AS invoice_id,
       coalesce(p.paid, 0) AS paid,
       i.total - coalesce(p.paid, 0) AS balance
  FROM invoices i
  LEFT JOIN (SELECT ra.invoice_id, sum(ra.amount) AS paid
               FROM receipt_applications ra JOIN receipts r ON r.id = ra.receipt_id
              WHERE r.status = 'finalized' GROUP BY ra.invoice_id) p ON p.invoice_id = i.id;
