import { AirshipServerAccessMode } from "@Easy/Core/Shared/Airship/Types/AirshipServerManager";
import { NetworkSignal } from "@Easy/Core/Shared/Network/NetworkSignal";

export const MenuRemotes = {
    CreateServer: new NetworkSignal<[AirshipServerAccessMode]>(`CreateServer`),
    JoinServer: new NetworkSignal<[string]>(`JoinServer`),
}