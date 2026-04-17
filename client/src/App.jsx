import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { Upload, FolderPlus, Trash2, Download, Copy, MoreVertical, LogOut, File, Folder, RefreshCw } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || ''

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/setup" element={<Setup />} />
        <Route path="/" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  )
}

function Login() {
  const [username, setUsername] = useState('gerardo')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    axios.get(`${API_URL}/api/setup-needed`).then(res => {
      if (res.data.needed) {
        navigate('/setup')
      }
    })
  }, [navigate])

  const handleLogin = async (e) => {
    e.preventDefault()
    try {
      const res = await axios.post(`${API_URL}/api/login`, { username, password })
      localStorage.setItem('token', res.data.token)
      localStorage.setItem('username', res.data.username)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.error || 'Error al iniciar sesión')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">🔥 File Manager</h1>
        <p className="text-center text-gray-500 mb-6">Acceso seguro a tus archivos</p>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Usuario</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="gerardo"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition font-medium"
          >
            Iniciar Sesión
          </button>
        </form>
      </div>
    </div>
  )
}

function Setup() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSetup = async (e) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden')
      return
    }
    if (password.length < 4) {
      setError('La contraseña debe tener al menos 4 caracteres')
      return
    }
    try {
      await axios.post(`${API_URL}/api/setup`, { password })
      navigate('/login')
    } catch (err) {
      setError(err.response?.data?.error || 'Error al configurar')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-500 to-teal-600">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">🔐 Primer Inicio</h1>
        <p className="text-center text-gray-500 mb-6">Configura tu contraseña</p>
        <form onSubmit={handleSetup} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirmar Contraseña</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              placeholder="••••••••"
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition font-medium"
          >
            Configurar
          </button>
        </form>
      </div>
    </div>
  )
}

function Dashboard() {
  const [currentPath, setCurrentPath] = useState('/')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [menuOpen, setMenuOpen] = useState(null)
  const [notification, setNotification] = useState(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [showRename, setShowRename] = useState(false)
  const [newName, setNewName] = useState('')
  const [itemToRename, setItemToRename] = useState(null)
  const [showCopy, setShowCopy] = useState(false)
  const [itemToCopy, setItemToCopy] = useState(null)
  const [showMove, setShowMove] = useState(false)
  const [itemToMove, setItemToMove] = useState(null)
  const [destPath, setDestPath] = useState('')
  const navigate = useNavigate()

  const token = localStorage.getItem('token')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    fetchFiles()
  }, [currentPath, token, navigate])

  const fetchFiles = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/files`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { path: currentPath }
      })
      setItems(res.data.items)
      setLoading(false)
    } catch (err) {
      console.error(err)
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    navigate('/login')
  }

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    const formData = new FormData()
    formData.append('file', file)

    try {
      await axios.post(`${API_URL}/api/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        params: { path: currentPath }
      })
      showNotification('Archivo subido exitosamente', 'success')
      fetchFiles()
    } catch (err) {
      showNotification('Error al subir archivo', 'error')
    }
  }

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return
    try {
      await axios.post(`${API_URL}/api/folder`, {
        path: currentPath,
        name: newFolderName
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      showNotification('Carpeta creada', 'success')
      setNewFolderName('')
      setShowNewFolder(false)
      fetchFiles()
    } catch (err) {
      showNotification('Error al crear carpeta', 'error')
    }
  }

  const handleDelete = async (item) => {
    if (!confirm(`¿Estás seguro de eliminar "${item.name}"?`)) return
    const itemPath = currentPath === '/' ? `/${item.name}` : `${currentPath}/${item.name}`
    try {
      await axios.delete(`${API_URL}/api/delete`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { path: itemPath }
      })
      showNotification('Eliminado exitosamente', 'success')
      fetchFiles()
    } catch (err) {
      showNotification('Error al eliminar', 'error')
    }
  }

  const handleDownload = async (item) => {
    const itemPath = currentPath === '/' ? `/${item.name}` : `${currentPath}/${item.name}`
    try {
      const res = await fetch(`${API_URL}/api/download?path=${encodeURIComponent(itemPath)}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) throw new Error('Download failed')
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = item.name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
    } catch (err) {
      showNotification('Error al descargar', 'error')
    }
  }

  const copyToClipboard = (text, type) => {
    // Fallback usando textarea para mejor compatibilidad
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    try {
      document.execCommand('copy')
      showNotification(`${type} copiada al portapapeles`, 'success')
    } catch (err) {
      showNotification('Error al copiar', 'error')
    }
    document.body.removeChild(textarea)
    setMenuOpen(null)
  }

  const showNotification = (message, type) => {
    setNotification({ message, type })
    setTimeout(() => setNotification(null), 3000)
  }

  const navigateToFolder = (folderName) => {
    const newPath = currentPath === '/' ? `/${folderName}` : `${currentPath}/${folderName}`
    setCurrentPath(newPath)
    setMenuOpen(null)
  }

  const navigateUp = () => {
    if (currentPath === '/') return
    const parts = currentPath.split('/').filter(Boolean)
    parts.pop()
    setCurrentPath(parts.length ? '/' + parts.join('/') : '/')
  }

  const handleRename = (item) => {
    setItemToRename(item)
    setNewName(item.name)
    setShowRename(true)
    setMenuOpen(null)
  }

  const handleRenameSubmit = async () => {
    if (!newName.trim() || !itemToRename) return
    const itemPath = currentPath === '/' ? `/${itemToRename.name}` : `${currentPath}/${itemToRename.name}`
    try {
      await axios.post(`${API_URL}/api/rename`, {
        path: itemPath,
        newName: newName
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      showNotification('Renombrado exitosamente', 'success')
      setShowRename(false)
      setItemToRename(null)
      setNewName('')
      fetchFiles()
    } catch (err) {
      showNotification(err.response?.data?.error || 'Error al renombrar', 'error')
    }
  }

  const handleCopy = (item) => {
    setItemToCopy(item)
    setDestPath(currentPath)
    setShowCopy(true)
    setMenuOpen(null)
  }

  const handleCopySubmit = async () => {
    if (!itemToCopy || !destPath) return
    const sourcePath = currentPath === '/' ? `/${itemToCopy.name}` : `${currentPath}/${itemToCopy.name}`
    try {
      await axios.post(`${API_URL}/api/copy`, {
        sourcePath: sourcePath,
        destPath: destPath
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      showNotification('Copiado exitosamente', 'success')
      setShowCopy(false)
      setItemToCopy(null)
      setDestPath('')
      fetchFiles()
    } catch (err) {
      showNotification(err.response?.data?.error || 'Error al copiar', 'error')
    }
  }

  const handleMove = (item) => {
    setItemToMove(item)
    setDestPath(currentPath)
    setShowMove(true)
    setMenuOpen(null)
  }

  const handleMoveSubmit = async () => {
    if (!itemToMove || !destPath) return
    const sourcePath = currentPath === '/' ? `/${itemToMove.name}` : `${currentPath}/${itemToMove.name}`
    try {
      await axios.post(`${API_URL}/api/move`, {
        sourcePath: sourcePath,
        destPath: destPath
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      showNotification('Movido exitosamente', 'success')
      setShowMove(false)
      setItemToMove(null)
      setDestPath('')
      fetchFiles()
    } catch (err) {
      showNotification(err.response?.data?.error || 'Error al mover', 'error')
    }
  }

  const handleBackup = async (item) => {
    const itemPath = currentPath === '/' ? `/${item.name}` : `${currentPath}/${item.name}`
    try {
      await axios.post(`${API_URL}/api/backup`, {
        path: itemPath
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })
      showNotification('Backup creado exitosamente', 'success')
      setMenuOpen(null)
      fetchFiles()
    } catch (err) {
      showNotification(err.response?.data?.error || 'Error al crear backup', 'error')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-xl text-gray-600">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold text-gray-800">🔥 File Manager</h1>
            <button
              onClick={navigateUp}
              disabled={currentPath === '/'}
              className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50 flex items-center"
            >
              ⬅️ Atrás
            </button>
            <button
              onClick={fetchFiles}
              className="px-3 py-1 bg-blue-100 text-blue-600 rounded hover:bg-blue-200 flex items-center"
              title="Refrescar"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <span className="text-gray-600 font-mono text-sm">{currentPath}</span>
          </div>
          <div className="flex items-center space-x-2">
            <label className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer">
              <Upload size={18} className="mr-2" />
              Subir
              <input type="file" onChange={handleUpload} className="hidden" />
            </label>
            <button
              onClick={() => setShowNewFolder(true)}
              className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              <FolderPlus size={18} className="mr-2" />
              Nueva Carpeta
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              <LogOut size={18} className="mr-2" />
              Salir
            </button>
          </div>
        </div>
      </div>

      {/* New Folder Modal */}
      {showNewFolder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Nueva Carpeta</h2>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nombre de la carpeta"
              className="w-full px-4 py-2 border rounded-lg mb-4"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
            />
            <div className="flex space-x-2">
              <button onClick={handleCreateFolder} className="flex-1 bg-green-600 text-white py-2 rounded-lg">
                Crear
              </button>
              <button onClick={() => { setShowNewFolder(false); setNewFolderName('') }} className="flex-1 bg-gray-300 py-2 rounded-lg">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification */}
      {notification && (
        <div className={`fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${
          notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'
        } text-white`}>
          {notification.message}
        </div>
      )}

      {/* File List */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {items.length === 0 ? (
          <div className="text-center text-gray-500 py-12">
            <Folder size={64} className="mx-auto mb-4 opacity-50" />
            <p>Carpeta vacía</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {items.map((item) => (
              <div
                key={item.name}
                className="bg-white rounded-xl shadow p-4 relative group hover:shadow-lg transition"
                onDoubleClick={() => item.isDirectory && navigateToFolder(item.name)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMenuOpen(item.name);
                }}
                style={{ cursor: item.isDirectory ? 'pointer' : 'default' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    {item.isDirectory ? (
                      <Folder className="text-yellow-500 flex-shrink-0" size={32} />
                    ) : (
                      <File className="text-blue-500 flex-shrink-0" size={32} />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-800 truncate" title={item.name}>{item.name}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {item.isDirectory ? 'Carpeta (doble click para abrir)' : `${(item.size / 1024).toFixed(2)} KB`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setMenuOpen(menuOpen === item.name ? null : item.name)}
                    className="p-1 hover:bg-gray-100 rounded flex-shrink-0"
                  >
                    <MoreVertical size={20} className="text-gray-500" />
                  </button>
                </div>

                {/* Context Menu */}
                {menuOpen === item.name && (
                  <div className="absolute right-2 top-10 bg-white rounded-lg shadow-xl border z-10 min-w-[180px]">
                    {item.isDirectory && (
                      <button
                        onClick={() => navigateToFolder(item.name)}
                        className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                      >
                        <Folder size={16} className="mr-2" />
                        Abrir
                      </button>
                    )}
                    {!item.isDirectory && (
                      <button
                        onClick={() => handleDownload(item)}
                        className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                      >
                        <Download size={16} className="mr-2" />
                        Descargar
                      </button>
                    )}
                    <button
                      onClick={() => copyToClipboard(item.absolutePath, 'Ruta absoluta')}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Copy size={16} className="mr-2" />
                      Copiar ruta absoluta
                    </button>
                    <button
                      onClick={() => copyToClipboard(item.relativePath, 'Ruta relativa')}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Copy size={16} className="mr-2" />
                      Copiar ruta relativa
                    </button>
                    <button
                      onClick={() => handleRename(item)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Copy size={16} className="mr-2" />
                      Renombrar
                    </button>
                    <button
                      onClick={() => handleCopy(item)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Copy size={16} className="mr-2" />
                      Copiar a...
                    </button>
                    <button
                      onClick={() => handleMove(item)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Folder size={16} className="mr-2" />
                      Mover a...
                    </button>
                    <button
                      onClick={() => handleBackup(item)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center"
                    >
                      <Copy size={16} className="mr-2" />
                      Crear backup
                    </button>
                    <button
                      onClick={() => handleDelete(item)}
                      className="w-full px-4 py-2 text-left hover:bg-red-50 text-red-600 flex items-center"
                    >
                      <Trash2 size={16} className="mr-2" />
                      Eliminar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {showRename && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Renombrar</h2>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg mb-4"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit()}
            />
            <div className="flex space-x-2">
              <button onClick={handleRenameSubmit} className="flex-1 bg-blue-600 text-white py-2 rounded-lg">
                Renombrar
              </button>
              <button onClick={() => { setShowRename(false); setItemToRename(null); setNewName('') }} className="flex-1 bg-gray-300 py-2 rounded-lg">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Copy Modal */}
      {showCopy && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Copiar a carpeta</h2>
            <p className="text-sm text-gray-600 mb-2">Carpeta actual: <code className="bg-gray-100 px-2 py-1 rounded">{currentPath}</code></p>
            <input
              type="text"
              value={destPath}
              onChange={(e) => setDestPath(e.target.value)}
              placeholder="/ruta/de/destino"
              className="w-full px-4 py-2 border rounded-lg mb-4"
            />
            <div className="flex space-x-2">
              <button onClick={handleCopySubmit} className="flex-1 bg-blue-600 text-white py-2 rounded-lg">
                Copiar
              </button>
              <button onClick={() => { setShowCopy(false); setItemToCopy(null); setDestPath('') }} className="flex-1 bg-gray-300 py-2 rounded-lg">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Modal */}
      {showMove && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Mover a carpeta</h2>
            <p className="text-sm text-gray-600 mb-2">Carpeta actual: <code className="bg-gray-100 px-2 py-1 rounded">{currentPath}</code></p>
            <input
              type="text"
              value={destPath}
              onChange={(e) => setDestPath(e.target.value)}
              placeholder="/ruta/de/destino"
              className="w-full px-4 py-2 border rounded-lg mb-4"
            />
            <div className="flex space-x-2">
              <button onClick={handleMoveSubmit} className="flex-1 bg-blue-600 text-white py-2 rounded-lg">
                Mover
              </button>
              <button onClick={() => { setShowMove(false); setItemToMove(null); setDestPath('') }} className="flex-1 bg-gray-300 py-2 rounded-lg">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-0" onClick={() => setMenuOpen(null)} />
      )}
    </div>
  )
}

export default App
