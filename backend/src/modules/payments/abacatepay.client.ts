import axios, { AxiosInstance } from 'axios';

interface CreateBillingInput {
  amount: number; // in cents
  methods: ('PIX' | 'CARD')[];
  description: string;
  externalId: string;
  customerId?: string;
  returnUrl?: string;
}

interface BillingResponse {
  id: string;
  url: string;
  amount: number;
  status: string;
}

export class AbacatePayClient {
  private http: AxiosInstance;

  constructor(apiKey: string, baseUrl?: string) {
    this.http = axios.create({
      baseURL: baseUrl || 'https://api.abacatepay.com',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });
  }

  async createBilling(input: CreateBillingInput): Promise<BillingResponse> {
    const { data } = await this.http.post('/v1/billing/create', {
      amount: input.amount,
      methods: input.methods,
      description: input.description,
      externalId: input.externalId,
      ...(input.customerId && { customerId: input.customerId }),
      ...(input.returnUrl && { returnUrl: input.returnUrl }),
    });
    return data;
  }
}
