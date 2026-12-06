import React, { useEffect, useState } from 'react';
import { FluidContainer, PageHeader } from '../components/ui/page';
import { diagnoseFish, type DiagnosisResult } from '../lib/ai';

export async function analyzePhoto(
  file: Blob,
  diagnose: (imageB64: string) => Promise<DiagnosisResult> = diagnoseFish,
): Promise<DiagnosisResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return diagnose(btoa(binary));
}

const Diagnose: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!imageFile) return;
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImageFile(file);
      setDiagnosis(null);
      setErrorMessage(null);
    }
  };

  const handleAnalyze = async () => {
    if (!imageFile) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      setDiagnosis(await analyzePhoto(imageFile));
    } catch (error) {
      console.error('Error diagnosing fish:', error);
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <FluidContainer>
      <PageHeader title="Fish Health Diagnostics" />

      <div className="grid items-start gap-3 xl:grid-cols-2">
      <div>
        <h2 className="text-xl font-semibold mb-3">Upload Fish Image</h2>
        <p className="mb-2">Upload a photo of your fish to get health diagnostics:</p>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="mb-4"
        />
        
        {imageFile && previewUrl && (
          <div className="mb-4 neu-pressed p-2 rounded-[20px]">
            <p className="mb-1">Selected Image:</p>
            <img
              src={previewUrl}
              alt="Selected fish"
              className="w-full max-w-64 aspect-square object-cover rounded-[16px]"
            />
          </div>
        )}
        
        <button
          onClick={handleAnalyze}
          disabled={!imageFile || isLoading}
          className="neu-btn-primary w-full sm:w-auto"
        >
          {isLoading ? 'Analyzing...' : 'Analyze Fish Health'}
        </button>
        
        {errorMessage && (
          <div className="mt-4 neu-pressed p-3 text-[var(--neu-bad)]">
            {errorMessage}
          </div>
        )}
      </div>

      {diagnosis && (
        <div className="neu-raised p-4">
          <h2 className="text-xl font-semibold mb-3">Diagnosis Result</h2>

          <div className="mb-3">
            <h3 className="font-medium">Condition:</h3>
            <p className="font-bold">{diagnosis.condition}</p>
          </div>

          <div className="mb-3">
            <h3 className="font-medium">Confidence:</h3>
            <span className="neu-chip text-[var(--neu-accent-ink)]">{(diagnosis.confidence * 100).toFixed(1)}%</span>
          </div>

          <div>
            <h3 className="font-medium mb-2">Treatment Steps:</h3>
            <ol className="list-decimal pl-5 text-[var(--neu-text)]">
              {diagnosis.treatmentSteps.map((step, index) => (
                <li key={index} className="mb-1">{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
      </div>
    </FluidContainer>
  );
};

export default Diagnose;