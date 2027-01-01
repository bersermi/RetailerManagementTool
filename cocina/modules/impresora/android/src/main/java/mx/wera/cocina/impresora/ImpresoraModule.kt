// ============================================================================
// BYTES TO A BLUETOOTH PRINTER ALREADY PAIRED. Card wera-mx/pendientes#175. What
// they say is JavaScript's (`cocina/src/lib/escpos.ts`), and so is asking for the
// permission (`cocina/src/lib/impresora.ts`): this file only lists and sends.
//
// ⚠️ THE OLD SERIAL PORT (SPP), which is what these printers speak. There is no
// iPhone half: Apple opens it only to the makers it has approved.
//
// ⚠️ IT SEARCHES FOR NOTHING — no discovery, not even stopping one, which would
// need BLUETOOTH_SCAN. Pairing is the phone's settings'.
//
// ⚠️ A PRINTER WITH NO PAPER STOPS TAKING BYTES AND SAYS NOTHING, and a blocked
// `write` has no limit of its own: a watch closes the line, which is what makes
// it fail. The same for one that is off, whose `connect` takes long to give up.
// ============================================================================
package mx.wera.cocina.impresora

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

// JavaScript has asked for the permission before calling; without it Android throws, and the call is rejected.
@SuppressLint("MissingPermission")
class ImpresoraModule : Module() {
  /** The printer takes one call at a time. */
  private val turno = Mutex()

  private val adaptador: BluetoothAdapter?
    get() = (appContext.reactContext?.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

  override fun definition() = ModuleDefinition {
    Name("Impresora")

    Function("encendido") { adaptador?.isEnabled == true }

    AsyncFunction("vinculadas") {
      adaptador?.bondedDevices.orEmpty().map {
        mapOf("nombre" to it.name, "direccion" to it.address, "imprime" to imprime(it))
      }
    }

    AsyncFunction("mandar") Coroutine { direccion: String, datos: ByteArray, trozo: Int, pausaMs: Int, esperaMs: Int ->
      turno.withLock { withContext(Dispatchers.IO) { mandar(direccion, datos, trozo, pausaMs.toLong(), esperaMs.toLong()) } }
    }
  }

  private suspend fun mandar(direccion: String, datos: ByteArray, trozo: Int, pausaMs: Long, esperaMs: Long) {
    val linea = conectar(direccion)
    try {
      val sale = linea.outputStream
      for (desde in datos.indices step trozo) {
        conLimite(linea) { sale.write(datos, desde, minOf(trozo, datos.size - desde)) }
        delay(pausaMs)
      }
      conLimite(linea) { sale.flush() }
      // Hung up on at once, some throw away what they had not printed yet.
      delay(esperaMs)
    } catch (fallo: IOException) {
      throw CodedException(CORTADA, "The printer stopped taking the ticket", fallo)
    } finally {
      cerrar(linea)
    }
  }

  /** Some of the cheap ones refuse the ciphered line and take the plain one. */
  private suspend fun conectar(direccion: String): BluetoothSocket {
    val adaptador = adaptador ?: throw CodedException(NO_RESPONDE, "This device has no Bluetooth", null)
    if (!BluetoothAdapter.checkBluetoothAddress(direccion)) throw CodedException(NO_RESPONDE, "Not an address", null)
    val aparato = adaptador.getRemoteDevice(direccion)
    val lineas = listOf(aparato::createRfcommSocketToServiceRecord, aparato::createInsecureRfcommSocketToServiceRecord)
    var ultimo: IOException? = null
    for (abre in lineas) {
      var linea: BluetoothSocket? = null
      try {
        val nueva = abre(PUERTO_SERIE)
        linea = nueva
        conLimite(nueva) { nueva.connect() }
        return nueva
      } catch (fallo: IOException) {
        linea?.let(::cerrar)
        ultimo = fallo
      }
    }
    throw CodedException(NO_RESPONDE, "The printer did not answer", ultimo)
  }

  /** Closing the line is the only thing that wakes a blocked call. */
  private suspend fun conLimite(linea: BluetoothSocket, hace: () -> Unit) = coroutineScope {
    val vigila = launch(Dispatchers.Default) {
      delay(CONTESTA_MS)
      cerrar(linea)
    }
    try {
      hace()
    } finally {
      vigila.cancel()
    }
  }

  private fun cerrar(linea: BluetoothSocket) {
    try {
      linea.close()
    } catch (_: IOException) {
      // It was closed already.
    }
  }

  /** What it says of itself. ⚠️ Many of the cheap ones say nothing, so it only sorts the list. */
  private fun imprime(aparato: BluetoothDevice): Boolean =
    (aparato.bluetoothClass?.deviceClass ?: 0) and IMPRESORA == IMPRESORA

  private companion object {
    const val NO_RESPONDE = "ERR_IMPRESORA_NO_RESPONDE"
    const val CORTADA = "ERR_IMPRESORA_CORTADA"
    const val CONTESTA_MS = 15_000L

    /** Imaging, and among them one that prints. */
    const val IMPRESORA = BluetoothClass.Device.Major.IMAGING or 0x80

    /** The serial port every one of them offers. */
    val PUERTO_SERIE: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  }
}
