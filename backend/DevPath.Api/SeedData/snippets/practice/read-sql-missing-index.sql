-- Shop database: orders schema and the hot queries used by the API.
-- SQL Server 2022.

CREATE TABLE dbo.Customers
(
    Id          INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_Customers PRIMARY KEY,
    Email       NVARCHAR(256)      NOT NULL,
    FullName    NVARCHAR(200)      NOT NULL,
    City        NVARCHAR(100)      NOT NULL,
    CreatedAt   DATETIME2(0)       NOT NULL CONSTRAINT DF_Customers_CreatedAt DEFAULT SYSUTCDATETIME()
);

CREATE UNIQUE INDEX UX_Customers_Email ON dbo.Customers (Email);
GO

CREATE TABLE dbo.Orders
(
    Id          INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_Orders PRIMARY KEY,
    CustomerId  INT                NOT NULL
        CONSTRAINT FK_Orders_Customers REFERENCES dbo.Customers (Id),
    Status      VARCHAR(20)        NOT NULL,
    PlacedAt    DATETIME2(0)       NOT NULL,
    ShippedAt   DATETIME2(0)       NULL,
    Total       DECIMAL(12, 2)     NOT NULL,
    Notes       NVARCHAR(MAX)      NULL
);

CREATE INDEX IX_Orders_Status ON dbo.Orders (Status);
GO

CREATE TABLE dbo.OrderLines
(
    Id          INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_OrderLines PRIMARY KEY,
    OrderId     INT                NOT NULL
        CONSTRAINT FK_OrderLines_Orders REFERENCES dbo.Orders (Id) ON DELETE CASCADE,
    ProductId   INT                NOT NULL,
    Quantity    INT                NOT NULL CONSTRAINT CK_OrderLines_Quantity CHECK (Quantity > 0),
    UnitPrice   DECIMAL(10, 2)     NOT NULL
);

CREATE INDEX IX_OrderLines_OrderId ON dbo.OrderLines (OrderId) INCLUDE (ProductId, Quantity, UnitPrice);
GO

----------------------------------------------------------------------------
-- 1. "My orders": the latest orders of one customer, 20 per page.
--    Called on every visit to /account/orders.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.GetCustomerOrders
    @CustomerId INT,
    @Page       INT = 1,
    @PageSize   INT = 20
AS
BEGIN
    SET NOCOUNT ON;

    SELECT o.Id, o.Status, o.PlacedAt, o.Total,
           (SELECT COUNT(*) FROM dbo.OrderLines l WHERE l.OrderId = o.Id) AS Items
    FROM dbo.Orders o
    WHERE o.CustomerId = @CustomerId
    ORDER BY o.PlacedAt DESC
    OFFSET (@Page - 1) * @PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;

    SELECT COUNT(*) AS Total FROM dbo.Orders WHERE CustomerId = @CustomerId;
END
GO

----------------------------------------------------------------------------
-- 2. Daily report: everything placed on one day.
--    Runs every night at 02:00 and from the admin dashboard.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.GetDailySales
    @Day DATE
AS
BEGIN
    SET NOCOUNT ON;

    SELECT c.City,
           COUNT(DISTINCT o.Id)               AS Orders,
           SUM(l.Quantity * l.UnitPrice)      AS Revenue
    FROM dbo.Orders o
    JOIN dbo.Customers c   ON c.Id = o.CustomerId
    JOIN dbo.OrderLines l  ON l.OrderId = o.Id
    WHERE CONVERT(DATE, o.PlacedAt) = @Day
      AND o.Status <> 'Cancelled'
    GROUP BY c.City
    ORDER BY Revenue DESC;
END
GO

----------------------------------------------------------------------------
-- 3. Packing screen: orders waiting to be packed, oldest first.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.GetOrdersToPack
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP (50) o.Id, o.PlacedAt, c.FullName, c.City
    FROM dbo.Orders o
    JOIN dbo.Customers c ON c.Id = o.CustomerId
    WHERE o.Status = 'Paid'
    ORDER BY o.PlacedAt;
END
GO

----------------------------------------------------------------------------
-- 4. Cleanup: remove test customers created by the QA team.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.DeleteTestCustomers
AS
BEGIN
    SET NOCOUNT ON;

    DELETE o
    FROM dbo.Orders o
    JOIN dbo.Customers c ON c.Id = o.CustomerId
    WHERE c.Email LIKE '%@qa.shop.local';

    DELETE FROM dbo.Customers WHERE Email LIKE '%@qa.shop.local';
END
GO

----------------------------------------------------------------------------
-- 5. Support search: find a customer by e-mail or name.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.SearchCustomers
    @Term NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP (20) c.Id, c.Email, c.FullName, c.City,
           (SELECT MAX(o.PlacedAt) FROM dbo.Orders o WHERE o.CustomerId = c.Id) AS LastOrderAt
    FROM dbo.Customers c
    WHERE c.Email = @Term
       OR c.FullName LIKE @Term + N'%'
    ORDER BY c.FullName;
END
GO

----------------------------------------------------------------------------
-- 6. Shipping update from the courier's webhook.
----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.MarkShipped
    @OrderId   INT,
    @ShippedAt DATETIME2(0)
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.Orders
    SET Status = 'Shipped', ShippedAt = @ShippedAt
    WHERE Id = @OrderId AND Status = 'Paid';

    IF @@ROWCOUNT = 0
        THROW 50001, 'Order not found or not paid.', 1;
END
GO

----------------------------------------------------------------------------
-- Data volume (production, December):
--   Customers   : 400,000 rows
--   Orders      : 5,000,000 rows, about 12 per customer, 14,000 new per day
--   OrderLines  : 16,000,000 rows
--   Status      : 'Shipped' 93%, 'Cancelled' 4%, 'Paid' 2%, 'Pending' 1%
----------------------------------------------------------------------------

-- Typical call from the API (Dapper):
--   EXEC dbo.GetCustomerOrders @CustomerId = 18342, @Page = 1, @PageSize = 20;
--
-- Execution plan of that call today:
--   Clustered Index Scan on PK_Orders: 5,000,000 rows read, 12 returned
--   Sort (PlacedAt DESC)
--   Nested Loops -> Index Seek on IX_OrderLines_OrderId
--   Clustered Index Scan on PK_Orders again for the COUNT(*)
