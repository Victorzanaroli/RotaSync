import { Company } from "../entities/Company";
import { AccountStatus, UserAccount } from "../entities/UserAccount";

export interface ICompanyRepository {
  getCompanyById(companyId: string): Promise<Company | null>;
  getCompanyByInviteCode(inviteCode: string): Promise<Company | null>;
  saveCompany(company: Company): Promise<void>;
  listCompanyCouriers(companyId: string): Promise<UserAccount[]>;
  updateCourierStatus(
    companyId: string,
    courierId: string,
    status: AccountStatus
  ): Promise<UserAccount>;
  removeCourierFromCompany(companyId: string, courierId: string): Promise<void>;
}
