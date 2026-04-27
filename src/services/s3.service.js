import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { awsCreds, awsWorkforceCreds, env } from '../configs/env.config.js';
import path from 'path';
import { fromInstanceMetadata, fromSSO } from '@aws-sdk/credential-providers';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getS3Config(workforce_upload = false) {
  let bucket;
  let region;
  let s3client;
  let ssoProfile;

  if (workforce_upload !== undefined && (workforce_upload !== 'false' || workforce_upload !== false) && (workforce_upload === true || workforce_upload === "true")) {
    bucket = awsWorkforceCreds.bucket;
    region = awsWorkforceCreds.region;
    ssoProfile = awsWorkforceCreds.ssoProfile;
  } else {
    bucket = awsCreds.bucket;
    region = awsCreds.region;
    ssoProfile = awsCreds.ssoProfile;
  }

  s3client = new S3Client({
    region,
    credentials: !env.local ? fromInstanceMetadata() : fromSSO({ profile: ssoProfile })
  });

  const baseUrl = `https://${bucket}.s3.${region}.amazonaws.com/`;

  return { s3client, bucketName: bucket, baseUrl };
}

let preSignOptions = {
    expiresIn: 3600,
};
  
async function gets3File(key, workforce_upload = false) {
  const { s3client, bucketName } = getS3Config(workforce_upload);
  const params = { Bucket: bucketName, Key: key };
  try {
    const checkIfExist = new HeadObjectCommand(params);
    await s3client.send(checkIfExist);
    
    const command = new GetObjectCommand(params);
    return await getSignedUrl(s3client, command, preSignOptions);
  } catch (err) {
    if (err.name === 'NotFound') throw new Error('File not found in S3');
    if (err.name === 'AccessDenied') throw new Error('Access denied to the S3 file');
    if (err.code === 'CredentialsError') throw new Error('AWS credentials are invalid or missing');
    throw new Error(`Failed to retrieve S3 file: ${err.message || 'Unexpected error'}`);
  }
};

async function putFileTos3(folderPath, file, workforce_upload = false) {
  try {
    const { s3client, bucketName, baseUrl } = getS3Config(workforce_upload);
    const ext = path.extname(file.originalname);
    const fileName = `${path.basename(file?.originalname || 'file', ext).replace(/\s+/g, '_')}_${Date.now()}${ext}`;
    const key = `${folderPath}/${fileName}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Body: file.buffer,
      Key: key,
      ContentType: file.mimetype
    });
  
    await s3client.send(command);
  
    return { url: `${baseUrl}${key}`, key };
  } catch (error) {
    if (error.name === 'ProviderError') throw new Error('File Upload timeout! Please contact support.');
    throw error;
  }
};

async function lists3Files(folderPath = '/', workforce_upload = false) {
  const { s3client, bucketName } = getS3Config(workforce_upload);
  const command = new ListObjectsV2Command({
    Bucket: bucketName,
    Prefix: folderPath
  });

  return await s3client.send(command);
};

async function deletes3File(key, workforce_upload = false) {
  if (!key) throw new Error('key is missing!');
  const { s3client, bucketName } = getS3Config(workforce_upload);

  let params = {
    Bucket: bucketName,
    Key: key 
  };

  try {
    const checkIfExist = new HeadObjectCommand(params);
    await s3client.send(checkIfExist);

    const command = new DeleteObjectCommand(params);
  
    return await s3client.send(command);
  } catch (error) {
    throw error;
  }
};

export { gets3File, putFileTos3, lists3Files, deletes3File };