using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using System.Net;

namespace Matelio.RAG.Api.Functions;

/// <summary>
/// CORS handler for preflight requests
/// </summary>
public class CorsFunction
{
    [Function("CorsHandler")]
    public HttpResponseData HandleCors(
        [HttpTrigger(AuthorizationLevel.Anonymous, "options", Route = "{*route}")] HttpRequestData req)
    {
        var response = req.CreateResponse(HttpStatusCode.OK);
        
        // Get the origin from the request
        var origin = "http://localhost:7071";
        if (req.Headers.TryGetValues("Origin", out var origins))
        {
            origin = origins.FirstOrDefault() ?? origin;
        }
        
        response.Headers.Add("Access-Control-Allow-Origin", origin);
        response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
        response.Headers.Add("Access-Control-Allow-Headers", "Content-Type, Content-Length, Authorization, X-Tenant-Id, X-File-Name, Accept");
        response.Headers.Add("Access-Control-Max-Age", "3600");
        response.Headers.Add("Access-Control-Allow-Credentials", "true");
        
        return response;
    }
}
