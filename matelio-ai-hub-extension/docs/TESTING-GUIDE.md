# Testing Guide - Generierte Clients testen

## 🧪 Übersicht: Test-Strategien

Nach der Code-Generierung hast du **3 Test-Ebenen**:

1. **Generated Tests** - Automatisch generierte Unit Tests (mit Moq)
2. **Integration Tests** - Tests gegen echte API
3. **Manual Testing** - Schnelles Ausprobieren in Console App

## 🚀 Schnelltest: Console App (5 Minuten)

Der schnellste Weg, deinen generierten Client zu testen:

### Schritt 1: Console App erstellen

```bash
# Im Workspace-Root
dotnet new console -n TestClient
cd TestClient

# Generierte Files referenzieren (oder als Projekt-Referenz)
# Oder: Files direkt kopieren
```

### Schritt 2: Dependencies installieren

```bash
dotnet add package Microsoft.Extensions.Http
dotnet add package Microsoft.Extensions.Logging.Console
dotnet add package Microsoft.Extensions.DependencyInjection
```

### Schritt 3: Program.cs schreiben

```csharp
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MyApp.PetstoreClient.Services;
using MyApp.PetstoreClient.Models;

// Setup DI Container
var services = new ServiceCollection();

// Logging
services.AddLogging(builder =>
{
    builder.AddConsole();
    builder.SetMinimumLevel(LogLevel.Information);
});

// HttpClient für Petstore
services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
    client.Timeout = TimeSpan.FromSeconds(30);
});

var serviceProvider = services.BuildServiceProvider();

// Client holen
var client = serviceProvider.GetRequiredService<PetstoreClient>();

Console.WriteLine("🧪 Testing Petstore Client...\n");

try
{
    // Test 1: Get available pets
    Console.WriteLine("Test 1: Fetching available pets...");
    var pets = await client.FindPetsByStatusAsync("available");
    Console.WriteLine($"✅ Found {pets.Count} available pets");
    
    if (pets.Count > 0)
    {
        var firstPet = pets[0];
        Console.WriteLine($"   First pet: {firstPet.Name} (ID: {firstPet.Id})");
    }

    // Test 2: Get specific pet by ID
    Console.WriteLine("\nTest 2: Getting pet by ID...");
    var pet = await client.GetPetByIdAsync(1);
    Console.WriteLine($"✅ Got pet: {pet.Name}");
    Console.WriteLine($"   Category: {pet.Category?.Name}");
    Console.WriteLine($"   Status: {pet.Status}");

    // Test 3: Create new pet
    Console.WriteLine("\nTest 3: Creating new pet...");
    var newPet = new Pet
    {
        Name = "TestDog",
        Status = "available",
        Category = new Category { Name = "Dogs" },
        Tags = new List<Tag> 
        { 
            new Tag { Name = "test" },
            new Tag { Name = "demo" }
        }
    };
    
    var createdPet = await client.AddPetAsync(newPet);
    Console.WriteLine($"✅ Created pet with ID: {createdPet.Id}");

    // Test 4: Update pet
    Console.WriteLine("\nTest 4: Updating pet...");
    createdPet.Name = "UpdatedDog";
    await client.UpdatePetAsync(createdPet);
    Console.WriteLine($"✅ Pet updated");

    // Test 5: Delete pet
    Console.WriteLine("\nTest 5: Deleting pet...");
    await client.DeletePetAsync(createdPet.Id);
    Console.WriteLine($"✅ Pet deleted");

    Console.WriteLine("\n🎉 All tests passed!");
}
catch (PetstoreClientException ex)
{
    Console.WriteLine($"❌ Error: {ex.Message}");
    Console.WriteLine($"   Inner: {ex.InnerException?.Message}");
}
catch (Exception ex)
{
    Console.WriteLine($"❌ Unexpected error: {ex.Message}");
}

Console.WriteLine("\nPress any key to exit...");
Console.ReadKey();
```

### Schritt 4: Ausführen

```bash
dotnet run
```

**Expected Output:**
```
🧪 Testing Petstore Client...

Test 1: Fetching available pets...
✅ Found 15 available pets
   First pet: doggie (ID: 1)

Test 2: Getting pet by ID...
✅ Got pet: doggie
   Category: Dogs
   Status: available

Test 3: Creating new pet...
✅ Created pet with ID: 9223372036854776302

Test 4: Updating pet...
✅ Pet updated

Test 5: Deleting pet...
✅ Pet deleted

🎉 All tests passed!
```

## 🧪 Unit Tests ausführen (Generiert)

Die Extension generiert automatisch Unit Tests. So führst du sie aus:

### Schritt 1: Test-Projekt erstellen

```bash
# Falls noch nicht vorhanden
dotnet new xunit -n MyApp.Tests
cd MyApp.Tests

# Dependencies installieren
dotnet add package xunit
dotnet add package xunit.runner.visualstudio
dotnet add package Moq
dotnet add package FluentAssertions
dotnet add package Microsoft.NET.Test.Sdk
```

### Schritt 2: Generierte Tests kopieren

Kopiere die generierten Test-Files:
```
Generated/Tests/PetstoreClientTests.cs
→ MyApp.Tests/PetstoreClientTests.cs
```

### Schritt 3: Tests ausführen

```bash
# Alle Tests
dotnet test

# Mit Details
dotnet test --logger "console;verbosity=detailed"

# Nur ein Test
dotnet test --filter "GetPetByIdAsync_Should_Return_Pet"
```

**Expected Output:**
```
Starting test execution, please wait...
A total of 1 test files matched the specified pattern.

Passed!  - Failed:     0, Passed:    10, Skipped:     0, Total:    10
```

## 🔗 Integration Tests (Echte API)

Teste gegen die echte API (nicht gemockt):

### IntegrationTests.cs

```csharp
using System;
using System.Net.Http;
using System.Threading.Tasks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;
using FluentAssertions;
using MyApp.PetstoreClient.Services;
using MyApp.PetstoreClient.Models;

namespace MyApp.Tests.Integration
{
    [Collection("Integration")]
    public class PetstoreIntegrationTests : IDisposable
    {
        private readonly ServiceProvider _serviceProvider;
        private readonly PetstoreClient _client;

        public PetstoreIntegrationTests()
        {
            var services = new ServiceCollection();
            
            services.AddLogging(builder => builder.AddConsole());
            
            services.AddHttpClient<PetstoreClient>(client =>
            {
                client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
                client.Timeout = TimeSpan.FromSeconds(30);
            });

            _serviceProvider = services.BuildServiceProvider();
            _client = _serviceProvider.GetRequiredService<PetstoreClient>();
        }

        [Fact]
        public async Task Should_Get_Available_Pets()
        {
            // Act
            var pets = await _client.FindPetsByStatusAsync("available");

            // Assert
            pets.Should().NotBeNull();
            pets.Should().NotBeEmpty();
        }

        [Fact]
        public async Task Should_Get_Pet_By_Id()
        {
            // Arrange
            var petId = 1L;

            // Act
            var pet = await _client.GetPetByIdAsync(petId);

            // Assert
            pet.Should().NotBeNull();
            pet.Id.Should().Be(petId);
            pet.Name.Should().NotBeNullOrEmpty();
        }

        [Fact]
        public async Task Should_Create_Update_And_Delete_Pet()
        {
            // Arrange
            var newPet = new Pet
            {
                Name = "IntegrationTestDog",
                Status = "available",
                Category = new Category { Name = "TestCategory" }
            };

            // Act - Create
            var createdPet = await _client.AddPetAsync(newPet);
            createdPet.Should().NotBeNull();
            createdPet.Id.Should().BeGreaterThan(0);

            // Act - Update
            createdPet.Name = "UpdatedTestDog";
            await _client.UpdatePetAsync(createdPet);
            
            var updatedPet = await _client.GetPetByIdAsync(createdPet.Id);
            updatedPet.Name.Should().Be("UpdatedTestDog");

            // Act - Delete
            await _client.DeletePetAsync(createdPet.Id);

            // Assert - Should be gone
            Func<Task> act = async () => await _client.GetPetByIdAsync(createdPet.Id);
            await act.Should().ThrowAsync<PetstoreClientException>();
        }

        [Fact]
        public async Task Should_Handle_Not_Found()
        {
            // Arrange
            var invalidId = 999999999L;

            // Act & Assert
            Func<Task> act = async () => await _client.GetPetByIdAsync(invalidId);
            await act.Should().ThrowAsync<PetstoreClientException>();
        }

        public void Dispose()
        {
            _serviceProvider?.Dispose();
        }
    }
}
```

### Ausführen

```bash
# Nur Integration Tests
dotnet test --filter "Category=Integration"

# Mit Code Coverage
dotnet test --collect:"XPlat Code Coverage"
```

## 🎭 Postman-Style Testing

Teste mit einer kleinen Web API:

### TestApi/Program.cs

```csharp
using MyApp.PetstoreClient.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
});

var app = builder.Build();

// Test Endpoint 1: Get all available pets
app.MapGet("/test/available-pets", async (PetstoreClient client) =>
{
    var pets = await client.FindPetsByStatusAsync("available");
    return Results.Ok(new 
    { 
        Count = pets.Count, 
        Pets = pets.Take(5) // First 5
    });
});

// Test Endpoint 2: Get pet by ID
app.MapGet("/test/pet/{id}", async (long id, PetstoreClient client) =>
{
    try
    {
        var pet = await client.GetPetByIdAsync(id);
        return Results.Ok(pet);
    }
    catch (PetstoreClientException ex)
    {
        return Results.NotFound(new { Error = ex.Message });
    }
});

// Test Endpoint 3: Create pet
app.MapPost("/test/pet", async (Pet pet, PetstoreClient client) =>
{
    var created = await client.AddPetAsync(pet);
    return Results.Created($"/test/pet/{created.Id}", created);
});

app.Run();
```

Starte die API:
```bash
dotnet run --project TestApi
```

Teste mit curl:
```bash
# Test 1: Get available pets
curl http://localhost:5000/test/available-pets

# Test 2: Get specific pet
curl http://localhost:5000/test/pet/1

# Test 3: Create pet
curl -X POST http://localhost:5000/test/pet \
  -H "Content-Type: application/json" \
  -d '{"name":"TestDog","status":"available"}'
```

## 🔍 OData Client Testing

Für OData APIs (SAP, Dynamics):

### OData Query Tests

```csharp
using MyApp.SAPClient.Services;

public class SAPClientTests
{
    private readonly SAPClient _client;

    [Fact]
    public async Task Should_Query_With_Filter()
    {
        // Arrange
        var filter = "Country eq 'DE'";
        var top = 10;

        // Act
        var result = await _client.GetBusinessPartnersAsync(
            top: top,
            filter: filter
        );

        // Assert
        result.Should().NotBeNull();
        result.Value.Should().HaveCountLessOrEqualTo(top);
        result.Value.Should().OnlyContain(bp => bp.Country == "DE");
    }

    [Fact]
    public async Task Should_Query_With_Expand()
    {
        // Arrange
        var expand = "Addresses,Contacts";

        // Act
        var result = await _client.GetBusinessPartnersAsync(
            top: 1,
            expand: expand
        );

        // Assert
        result.Value.First().Addresses.Should().NotBeNull();
        result.Value.First().Contacts.Should().NotBeNull();
    }

    [Fact]
    public async Task Should_Handle_Pagination()
    {
        // Act - Page 1
        var page1 = await _client.GetBusinessPartnersAsync(top: 10, skip: 0);
        
        // Act - Page 2
        var page2 = await _client.GetBusinessPartnersAsync(top: 10, skip: 10);

        // Assert
        page1.Value.Should().NotIntersectWith(page2.Value);
        page1.NextLink.Should().NotBeNullOrEmpty();
    }
}
```

## 🐛 Debugging Tips

### 1. HTTP Traffic sniffen

```csharp
// In Program.cs - für Debugging
services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
})
.AddHttpMessageHandler(() => new LoggingHandler()); // Custom handler

public class LoggingHandler : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, 
        CancellationToken cancellationToken)
    {
        Console.WriteLine($"Request: {request.Method} {request.RequestUri}");
        
        if (request.Content != null)
        {
            var content = await request.Content.ReadAsStringAsync();
            Console.WriteLine($"Body: {content}");
        }

        var response = await base.SendAsync(request, cancellationToken);

        Console.WriteLine($"Response: {response.StatusCode}");
        
        return response;
    }
}
```

### 2. Fiddler/Postman als Proxy

```csharp
services.AddHttpClient<PetstoreClient>(client =>
{
    client.BaseAddress = new Uri("https://petstore3.swagger.io/api/v3");
})
.ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
{
    Proxy = new WebProxy("http://localhost:8888"), // Fiddler
    UseProxy = true
});
```

### 3. Response inspizieren

```csharp
try
{
    var pet = await _client.GetPetByIdAsync(123);
}
catch (PetstoreClientException ex)
{
    Console.WriteLine($"Error: {ex.Message}");
    Console.WriteLine($"Inner: {ex.InnerException?.Message}");
    
    if (ex.InnerException is HttpRequestException httpEx)
    {
        Console.WriteLine($"Status Code: {httpEx.StatusCode}");
    }
}
```

## 📊 Code Coverage

```bash
# Tests mit Coverage ausführen
dotnet test --collect:"XPlat Code Coverage"

# Report generieren (ReportGenerator installieren)
dotnet tool install -g dotnet-reportgenerator-globaltool

reportgenerator \
  -reports:"**/coverage.cobertura.xml" \
  -targetdir:"coverage-report" \
  -reporttypes:Html

# Report öffnen
start coverage-report/index.html
```

## ✅ Test Checklist

Nach der Code-Generierung solltest du testen:

### Basic Tests (Schnelltest mit Console App)
- [ ] Client instanziiert erfolgreich
- [ ] GET Endpoint funktioniert
- [ ] POST Endpoint funktioniert (Create)
- [ ] PUT/PATCH Endpoint funktioniert (Update)
- [ ] DELETE Endpoint funktioniert
- [ ] Error Handling funktioniert (404, 500)

### Unit Tests (Generierte Tests)
- [ ] Alle generierten Tests laufen durch
- [ ] Mocking funktioniert korrekt
- [ ] Assertions sind sinnvoll

### Integration Tests
- [ ] Tests gegen echte API laufen
- [ ] CRUD-Zyklus komplett
- [ ] Pagination funktioniert (bei Listen)
- [ ] Filter/Search funktioniert

### OData Spezifisch
- [ ] $filter funktioniert
- [ ] $expand lädt Navigation Properties
- [ ] $select limitiert Felder
- [ ] $orderby sortiert
- [ ] $top/$skip für Pagination

### Edge Cases
- [ ] Große Responses (>1000 Items)
- [ ] Timeout-Verhalten
- [ ] Retry bei transienten Fehlern
- [ ] Null-Handling in DTOs

## 🚀 Performance Testing

```csharp
using System.Diagnostics;

[Fact]
public async Task Should_Complete_Within_Timeout()
{
    // Arrange
    var stopwatch = Stopwatch.StartNew();
    
    // Act
    var pets = await _client.FindPetsByStatusAsync("available");
    
    // Assert
    stopwatch.Stop();
    stopwatch.ElapsedMilliseconds.Should().BeLessThan(2000); // < 2 sec
}

[Fact]
public async Task Should_Handle_Concurrent_Requests()
{
    // Arrange
    var tasks = Enumerable.Range(1, 10)
        .Select(i => _client.GetPetByIdAsync(i));
    
    // Act
    var results = await Task.WhenAll(tasks);
    
    // Assert
    results.Should().HaveCount(10);
    results.Should().OnlyContain(p => p != null);
}
```

## 🎓 Beispiel: Vollständiger Test-Workflow

```bash
# 1. Console App für Schnelltest
cd TestClient
dotnet run
# → Verifiziere: Alle 5 Tests grün

# 2. Unit Tests
cd ../MyApp.Tests
dotnet test
# → Verifiziere: Alle Tests grün

# 3. Integration Tests
dotnet test --filter "Category=Integration"
# → Verifiziere: CRUD funktioniert

# 4. Code Coverage
dotnet test --collect:"XPlat Code Coverage"
reportgenerator -reports:"**/coverage.cobertura.xml" -targetdir:"coverage"
start coverage/index.html
# → Verifiziere: >80% Coverage

# 5. Performance Test
dotnet test --filter "Category=Performance"
# → Verifiziere: Response Times OK
```

## 🔐 Testing mit Authentication

### API Key Testing

```csharp
services.AddHttpClient<SAPClient>(client =>
{
    client.BaseAddress = new Uri("https://sap-gateway.com");
})
.ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler())
.AddHttpMessageHandler(() => new ApiKeyHandler("your-api-key"));

public class ApiKeyHandler : DelegatingHandler
{
    private readonly string _apiKey;

    public ApiKeyHandler(string apiKey)
    {
        _apiKey = apiKey;
    }

    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        request.Headers.Add("X-API-Key", _apiKey);
        return base.SendAsync(request, cancellationToken);
    }
}
```

### Bearer Token Testing

```csharp
services.AddHttpClient<MyApiClient>(client =>
{
    client.BaseAddress = new Uri("https://api.example.com");
})
.AddHttpMessageHandler<TokenHandler>();

public class TokenHandler : DelegatingHandler
{
    private readonly ITokenService _tokenService;

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        var token = await _tokenService.GetTokenAsync();
        request.Headers.Authorization = 
            new AuthenticationHeaderValue("Bearer", token);
        
        return await base.SendAsync(request, cancellationToken);
    }
}
```

---

## 📝 Zusammenfassung

**Empfohlener Test-Flow:**

1. **Schnelltest (5 min)**: Console App → alle CRUD-Operationen
2. **Unit Tests (10 min)**: Generierte Tests ausführen
3. **Integration Tests (30 min)**: Gegen echte API testen
4. **Production Ready**: Coverage >80%, alle Edge Cases getestet

**Tools:**
- ✅ Console App für schnelle Iteration
- ✅ xUnit + Moq für Unit Tests
- ✅ Integration Tests für Realitäts-Check
- ✅ Fiddler/Postman für HTTP-Debugging
- ✅ dotnet test für alles

**Zeit gespart:** Manuelle Tests (1 Tag) → Automatisiert (30 Minuten) ⚡
