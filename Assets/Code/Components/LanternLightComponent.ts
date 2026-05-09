export default class LanternLightComponent extends AirshipBehaviour {
    public Light: Light
    public Enabled: boolean = true

    override OnEnable() {
        this.OnChange()
    }

    public OnChange() {
        this.Light.gameObject.SetActive(this.Enabled)
    }
}