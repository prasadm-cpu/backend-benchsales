import axios from "axios";
import { backendDomain } from "../configs/env.config.js";
import { ResponseError } from "./wrappers/responseWrapper.util.js";

export async function axiosServices({ 
  method = 'GET', 
  baseURL, 
  // timeout = 5000, 
  cookies, 
  params,
  body, // Added body parameter
  headers // Added headers parameter
}) {
  const client = axios.create({
    baseURL,
    // timeout,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json', 
    }
  });

  client.interceptors.request.use((config) => {
    config.method = method;   
    config.params = params;
    
    // Merge custom headers with default headers
    config.headers["Origin"] = backendDomain;
    if (headers) {
      Object.assign(config.headers, headers);
    }
    
    // Add body/data to request
    if (body) {
      config.data = body;
    }
    
    if (cookies) {
      if (typeof cookies === "string") {
        config.headers["Cookie"] = cookies;
      } else if (typeof cookies === "object") {
        config.headers["Cookie"] = Object.entries(cookies)
          .map(([k, v]) => `${k}=${v}`)
          .join("; ");
      }
    }
    
    return config;
  });

  try {
    return await client.request({});
  } catch (error) {
    console.log("error",error);
    if (error.response) {
      throw new ResponseError(
        6,
        error.response.status, // Fixed: should be error.response.status
        error.response.data || `Request failed with status ${error.response.status}`
      );
    } else if (error.request) {
      throw new ResponseError(6, 500, error.message || "No response received");
    } else {
      throw new ResponseError(6, 500, error.message || "Axios configuration error");
    }
  }
}
