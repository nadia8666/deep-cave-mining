import { Airship, Platform } from "@Easy/Core/Shared/Airship";
import { Player } from "@Easy/Core/Shared/Player/Player";
import { Env, EnvStart } from "@NauticalNomads/EnvDecorator/Code";
import { MenuRemotes } from "CodeMenu/MenuRemotes";

@EnvStart(Env.Server)
export default class TeleportManager extends AirshipSingleton {
    public StartServer() {
        MenuRemotes.CreateServer.server.OnClientEvent((Player, Access) => {
            const Server = Platform.Server.ServerManager.CreateServer({
                sceneId: "Main",
                accessMode: Access
            }).expect() // errors on fail? i think it should. TODO: test

            const Party = Platform.Server.Party.GetPartyForUserId(Player.userId).expect()

            if (Party) {
                const ToTeleport: Player[] = []
                for (const [_, Member] of pairs(Party.members)) {
                    const InServer = Airship.Players.FindByUserId(Member.uid)

                    if (InServer) {
                        ToTeleport.push(InServer)
                    }
                }

                Platform.Server.Transfer.TransferGroupToMatchingServer(ToTeleport, {
                    serverId: Server.serverId,
                    sceneId: "Main"
                })
            } else {
                Platform.Server.Transfer.TransferToMatchingServer(Player, {
                    serverId: Server.serverId,
                    sceneId: "Main"
                })
            }
        })

        MenuRemotes.JoinServer.server.OnClientEvent((Player, ServerID) => {
            Platform.Server.Transfer.TransferToServer(Player, ServerID)
        })
    }
}