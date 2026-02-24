using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using System.Net;

namespace Matelio.RAG.Api.Functions;

public class TestFunction
{
    private readonly ILogger<TestFunction> _logger;

    public TestFunction(ILogger<TestFunction> logger)
    {
        _logger = logger;
    }

    [Function("TestUpload")]
    public async Task<HttpResponseData> TestUploadAsync(
        [HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "test/upload")] HttpRequestData req)
    {
        _logger.LogInformation("TEST UPLOAD CALLED!");
        
        var response = req.CreateResponse(HttpStatusCode.OK);
        response.Headers.Add("Access-Control-Allow-Origin", "*");
        await response.WriteStringAsync("TEST OK");
        return response;
    }
}
